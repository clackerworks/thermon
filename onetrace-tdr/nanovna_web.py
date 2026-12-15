"""Loopback-only browser interface for the lab NanoVNA-H (scan firmware)."""

import argparse
import json
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
import pynanovna
from pynanovna.calibration.calibration import Calibration


def grid(request):
    start, stop, points = (request.get(k) for k in ("start", "stop", "points"))
    if not all(type(v) is int for v in (start, stop, points)):
        raise ValueError("Span and point count must be integers.")
    if not (10_000 <= start < stop <= 900_000_000 and 2 <= points <= 101
            and stop - start >= points - 1):
        raise ValueError("Use 10 kHz to 900 MHz, 2 to 101 points, at least 1 Hz apart.")
    return start, stop, points


def acquire(port, start, stop, points):
    iface = next((i for i in pynanovna.get_interfaces() if i.port == port), None)
    if iface is None:
        raise ValueError("Instrument not found. Refresh ports and check USB.")
    iface.open()
    try:
        hw = pynanovna.hw.get_VNA(iface)
        if not hw or hw.name != "NanoVNA-H" or hw.sweep_method != "scan":
            raise ValueError("This interface requires a NanoVNA-H with scan firmware.")
        if list(hw.exec_command(f"scan {start} {stop} {points}")):
            raise ValueError("Instrument rejected the sweep.")
        freq = np.array(hw.read_frequencies(), dtype=int)
        if (len(freq) != points or freq[0] != start or freq[-1] != stop
                or not np.all(np.diff(freq) > 0)):
            raise ValueError("Instrument did not return the requested frequency grid.")
        traces = []
        for channel in (0, 1):
            values = np.array([line.split() for line in hw.exec_command(f"data {channel}")], dtype=float)
            if values.shape != (points, 2) or not np.isfinite(values).all():
                raise ValueError(f"Incomplete or invalid CH{channel} trace.")
            traces.append(values[:, 0] + 1j * values[:, 1])
        return freq, *traces
    finally:
        iface.close()


def measure(request, cal):
    start, stop, points = grid(request)
    port = request.get("port")
    if port == "demo":
        f = np.linspace(start, stop, points, dtype=int)
        s11 = 0.4 * np.exp(-2j * np.pi * f * 8e-9)
        s21 = np.exp(-2j * np.pi * f * 5e-9) / (1 + 1j * f / 80e6)
    else:
        if request.get("safe") is not True:
            raise ValueError("Confirm that both ports are connected only to an isolated, de-energized setup.")
        f, s11, s21 = acquire(port, start, stop, points)
    label = "Instrument output (no host correction)"
    if request.get("correct"):
        if port == "demo" or not cal or not np.array_equal(f, cal.dataset.frequencies()):
            raise ValueError("CH0 correction requires a live sweep on the exact loaded calibration grid.")
        s11 = cal.correct11(s11, f)
        if not np.isfinite(s11).all():
            raise ValueError("Non-finite S11 after calibration.")
        label = "Host SOL correction applied to S11 only"
    return {"source": port, "calibration": label if port != "demo" else "Synthetic",
            "rows": np.column_stack((f, s11.real, s11.imag, s21.real, s21.imag)).tolist()}


class Handler(BaseHTTPRequestHandler):
    def send_body(self, status, body, mime):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def json(self, status, value):
        self.send_body(status, json.dumps(value, allow_nan=False).encode(), "application/json")

    def local(self):
        return self.headers.get("Host") in {
            f"{host}:{self.server.server_port}" for host in ("127.0.0.1", "localhost")}

    def do_GET(self):
        if not self.local():
            return self.send_error(403)
        if self.path == "/":
            return self.send_body(200, Path(__file__).with_name("nanovna_web.html").read_bytes(),
                                  "text/html; charset=utf-8")
        if self.path == "/api/status":
            return self.json(200, {"ports": [i.port for i in pynanovna.get_interfaces()],
                                   "cal": self.server.cal_name, "token": self.server.token})
        self.send_error(404)

    def do_POST(self):
        if not self.local() or self.headers.get("X-VNA-Token") != self.server.token:
            return self.send_error(403)
        if self.path != "/api/sweep":
            return self.send_error(404)
        if not self.server.lock.acquire(blocking=False):
            return self.json(409, {"error": "Another sweep is running."})
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 4096:
                raise ValueError("Invalid request length.")
            request = json.loads(self.rfile.read(size))
            if not isinstance(request, dict):
                raise ValueError("Expected sweep settings.")
            result = measure(request, self.server.cal)
        except (ValueError, TypeError, OSError, RuntimeError) as exc:
            return self.json(400, {"error": str(exc)})
        except Exception:
            return self.json(500, {"error": "Instrument communication failed. Check USB and retry."})
        finally:
            self.server.lock.release()
        self.json(200, result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765, help="Local web port (default 8765)")
    parser.add_argument("--cal", type=Path, help="Optional pynanovna CH0 SOL calibration file")
    args = parser.parse_args()
    cal = None
    if args.cal:
        cal = Calibration()
        cal.load(str(args.cal))
        cal.calc_corrections()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.lock = threading.Lock()
        server.token = secrets.token_urlsafe(32)
        server.cal, server.cal_name = cal, args.cal.name if args.cal else None
        print(f"NanoVNA: http://127.0.0.1:{server.server_port} (Ctrl+C to stop)", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
