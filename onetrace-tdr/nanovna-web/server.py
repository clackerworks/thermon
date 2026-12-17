#!/usr/bin/env python3
"""NanoVNA Web Control - compact browser UI for NanoVNA / NanoVNA-H (0.4.x USB shell).

Usage:
    python server.py                      # auto-detect the NanoVNA, serve on http://127.0.0.1:8765
    python server.py --port COM4 --http-port 8765 --host 0.0.0.0 --open
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import threading
import time
import webbrowser
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import serial
from serial.tools import list_ports

PROMPT = b"ch> "
CAPTURE_BYTES = 320 * 240 * 2
NANOVNA_IDS = {(0x0483, 0x5740)}
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
# These never return to the prompt on 0.4.x firmware (endless loops / shell exit).
BLOCKED = {"test", "touchtest", "exit"}
CMD_RE = re.compile(r"^[\x20-\x7e]{1,120}$")
CAL_COLLECT = {"open", "short", "load", "isoln", "thru"}
MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
}
SHADOW_DEFAULTS = {
    "running": True, "power": None, "transform": None, "tdfunc": None,
    "tdwindow": None, "sample": None, "offset": None, "cw": None,
}


class DeviceError(Exception):
    pass


def _num(text: str) -> float | None:
    v = float(text)
    return v if math.isfinite(v) else None


def parse_sweep(lines):
    f0, f1, pts = (int(v) for v in lines[0].split()[:3])
    if f1 > 0:
        start, stop, mode = f0, f1, "startstop"
    else:
        span = -f1
        start, stop = f0 - span // 2, f0 + span // 2
        mode = "cw" if span == 0 else "centerspan"
    return {"start": start, "stop": stop, "center": (start + stop) // 2,
            "span": stop - start, "points": pts, "mode": mode}


def parse_traces(lines):
    out = [{"id": i, "enabled": False} for i in range(4)]
    for ln in lines:
        p = ln.split()
        if len(p) >= 5 and p[0].isdigit() and int(p[0]) < 4:
            i = int(p[0])
            out[i] = {"id": i, "enabled": True, "type": p[1].lower(),
                      "ch": int(p[2][-1]), "scale": float(p[3]), "refpos": float(p[4])}
    return out


def parse_markers(lines):
    out = [{"id": n, "enabled": False} for n in range(1, 5)]
    for ln in lines:
        p = ln.split()
        if len(p) == 3 and all(x.lstrip("-").isdigit() for x in p) and 1 <= int(p[0]) <= 4:
            n = int(p[0])
            out[n - 1] = {"id": n, "enabled": True, "index": int(p[1]), "freq": int(p[2])}
    return out


def parse_data(lines):
    out = []
    for ln in lines:
        p = ln.split()
        if len(p) >= 2:
            out.append([_num(p[0]), _num(p[1])])
    return out


class NanoVNA:
    def __init__(self, port: str | None = None, baud: int = 115200):
        self.req_port = port
        self.baud = baud
        self.ser: serial.Serial | None = None
        self.port: str | None = None
        self.lock = threading.RLock()
        self._plock = threading.Lock()
        self._pending = 0
        self.ident: dict = {}
        self.shadow = dict(SHADOW_DEFAULTS)

    # ----------------------------------------------------------- connection
    @staticmethod
    def detect():
        return [p.device for p in list_ports.comports() if (p.vid, p.pid) in NANOVNA_IDS]

    @property
    def connected(self):
        return self.ser is not None and self.ser.is_open

    def close(self):
        if self.ser is not None:
            try:
                self.ser.close()
            except Exception:
                pass
        self.ser = None

    def connect(self, port: str | None = None):
        with self.lock:
            if port:
                self.req_port = port
            self.close()
            target = self.req_port or next(iter(self.detect()), None)
            if not target:
                raise DeviceError("NanoVNA not found (no USB serial device 0483:5740)")
            try:
                self.ser = serial.Serial(target, self.baud, timeout=0.05, write_timeout=2)
            except serial.SerialException as e:
                self.ser = None
                raise DeviceError(f"cannot open {target}: {e}") from e
            self.port = target
            try:
                self._sync()
                ver, info = self._exchange(["version", "info"])
            except DeviceError:
                self.close()
                raise
            board = next((ln.split(":", 1)[1].strip() for ln in info if ln.startswith("Board")), "NanoVNA")
            self.ident = {"version": ver[0] if ver else "?", "board": board, "info": info}
            self.shadow = dict(SHADOW_DEFAULTS)

    def _ensure(self):
        if not self.connected:
            self.connect()

    def _drop(self):
        self.close()

    def _sync(self):
        """Flush partial output and wait for a fresh prompt."""
        self.ser.reset_input_buffer()
        self.ser.write(b"\r")
        buf = bytearray()
        deadline = time.monotonic() + 3
        while time.monotonic() < deadline:
            chunk = self.ser.read(self.ser.in_waiting or 1)
            if chunk:
                buf += chunk
            elif buf.endswith(PROMPT):
                return
        raise DeviceError("no shell prompt from device")

    def _exchange(self, cmds, idle_timeout=6.0):
        """Send pipelined commands; return a list of output-line lists (echo stripped)."""
        payload = "".join(c + "\r" for c in cmds).encode("ascii")
        n = len(cmds)
        try:
            self.ser.reset_input_buffer()
            self.ser.write(payload)
            buf = bytearray()
            last = time.monotonic()
            while buf.count(PROMPT) < n:
                chunk = self.ser.read(self.ser.in_waiting or 1)
                if chunk:
                    buf += chunk
                    last = time.monotonic()
                elif time.monotonic() - last > idle_timeout:
                    pending = cmds[min(buf.count(PROMPT), n - 1)]
                    try:
                        self._sync()
                    except Exception:
                        pass
                    raise DeviceError(f"timeout waiting for '{pending}'")
        except (serial.SerialException, OSError) as e:
            self._drop()
            raise DeviceError(f"serial error: {e}") from e
        segs = buf.decode("ascii", "replace").split("ch> ")
        out = []
        for seg in segs[:n]:
            lines = [ln.strip() for ln in seg.replace("\r", "").split("\n")]
            out.append([ln for ln in lines[1:] if ln])
        return out

    @contextmanager
    def priority(self):
        """Interactive commands jump ahead of the background poll."""
        with self._plock:
            self._pending += 1
        try:
            with self.lock:
                self._ensure()
                yield
        finally:
            with self._plock:
                self._pending -= 1

    def _yield_to_commands(self):
        t = time.monotonic()
        while self._pending and time.monotonic() - t < 10:
            time.sleep(0.005)

    # -------------------------------------------------------------- commands
    def _track(self, line: str):
        p = line.split()
        c, a = p[0].lower(), p[1:]
        sh = self.shadow
        try:
            if c in ("pause", "scan"):
                sh["running"] = False
            elif c == "freq" and a:
                sh["running"] = False
                sh["cw"] = int(a[0])
            elif c == "resume":
                sh["running"] = True
                sh["cw"] = None
            elif c == "recall":
                sh["running"] = True
                sh["cw"] = None
                sh["transform"] = sh["tdfunc"] = sh["tdwindow"] = None
            elif c == "power" and a:
                sh["power"] = int(a[0])
            elif c == "offset" and a:
                sh["offset"] = int(a[0])
            elif c == "sample" and a:
                sh["sample"] = a[0]
            elif c == "transform":
                for t in a:
                    if t in ("on", "off"):
                        sh["transform"] = t
                    elif t in ("impulse", "step", "bandpass"):
                        sh["tdfunc"] = t
                    elif t in ("minimum", "normal", "maximum"):
                        sh["tdwindow"] = t
        except ValueError:
            pass

    def command(self, line: str):
        line = line.strip()
        if not CMD_RE.match(line):
            raise ValueError("invalid command")
        head = line.split()[0].lower()
        if head in BLOCKED:
            raise ValueError(f"'{head}' is blocked: it never returns to the prompt on this firmware")
        if head == "capture":
            raise ValueError("use the LCD tab (GET /api/capture) for screen capture")
        if head == "reset":
            self.reset(dfu="dfu" in line.lower().split()[1:])
            return ["Performing reset"]
        timeout = 130.0 if head == "touchcal" else 15.0
        with self.priority():
            out = self._exchange([line], idle_timeout=timeout)[0]
            self._track(line)
            return out

    def commands(self, lines):
        out = []
        for ln in lines:
            out.extend(self.command(ln))
        return out

    def reset(self, dfu=False):
        with self.priority():
            try:
                self.ser.write(b"reset dfu\r" if dfu else b"reset\r")
                self.ser.flush()
            except (serial.SerialException, OSError):
                pass
            time.sleep(0.3)
            self.close()

    def capture(self) -> bytes:
        with self.priority():
            try:
                self.ser.reset_input_buffer()
                self.ser.write(b"capture\r")
                buf = bytearray()
                last = time.monotonic()
                need = None
                while need is None or len(buf) < need:
                    chunk = self.ser.read(self.ser.in_waiting or 1)
                    if chunk:
                        buf += chunk
                        last = time.monotonic()
                    elif time.monotonic() - last > 5:
                        raise DeviceError("timeout during capture")
                    if need is None and b"\n" in buf:
                        need = buf.index(b"\n") + 1 + CAPTURE_BYTES + len(PROMPT)
            except (serial.SerialException, OSError) as e:
                self._drop()
                raise DeviceError(f"serial error: {e}") from e
            start = buf.index(b"\n") + 1
            return bytes(buf[start:start + CAPTURE_BYTES])

    def cal_step(self, step: str, slot: int | None = None):
        """Calibration wizard step. Collect steps wait for fresh sweeps so the
        standard that was just connected is what gets measured."""
        with self.priority():
            if step == "reset":
                self._exchange(["cal reset", "edelay 0", "transform off"])
                self.shadow["transform"] = "off"
            elif step in CAL_COLLECT:
                if not self.shadow["running"]:
                    self._exchange(["resume"])
                    self._track("resume")
                status = self._exchange(["cal"])[0]
                if status and "cal'ed" in status[0].split():
                    self._exchange(["cal off"])  # standards must be measured raw
                self._exchange(["marker"])        # wait for the in-progress sweep to end
                time.sleep(0.3)                   # let the next sweep start
                self._exchange(["marker"], idle_timeout=10)  # ...and complete
                self._exchange([f"cal {step}"], idle_timeout=10)
            elif step in ("done", "on", "off"):
                self._exchange([f"cal {step}"], idle_timeout=10)
            elif step in ("save", "recall", "in") and slot is not None and 0 <= slot <= 4:
                line = f"cal in {slot}" if step == "in" else f"{step} {slot}"
                self._exchange([line], idle_timeout=10)
                self._track(line)
            else:
                raise ValueError("invalid calibration step")
            status = self._exchange(["cal"])[0]
            return status[0].split() if status else []

    def single(self, s21=True, markers=True):
        with self.priority():
            sw = parse_sweep(self._exchange(["sweep"])[0])
            line = f"scan {sw['start']} {sw['stop']}"
            self._exchange([line], idle_timeout=15)
            self._track(line)
        return self.poll(s21, markers)

    # ------------------------------------------------------------------ poll
    def poll(self, s21=True, markers=True):
        stages = [["sweep", "frequencies", "trace", "cal", "edelay", "vbat", "data 0"]]
        if s21:
            stages.append(["data 1"])
        if markers:
            stages.append(["marker"])
        res = {}
        t0 = time.monotonic()
        for st in stages:
            self._yield_to_commands()
            with self.lock:
                self._ensure()
                res.update(zip(st, self._exchange(st)))
        try:
            freqs = [int(x) for x in res["frequencies"] if x.isdigit()]
            n = len(freqs)
            return {
                "ok": True, "connected": True, "port": self.port,
                "ident": self.ident,
                "sweep": parse_sweep(res["sweep"]),
                "freqs": freqs,
                "s11": parse_data(res["data 0"])[:n],
                "s21": parse_data(res["data 1"])[:n] if s21 else None,
                "traces": parse_traces(res["trace"]),
                "markers": parse_markers(res["marker"]) if markers else None,
                "cal": res["cal"][0].split() if res["cal"] else [],
                "edelay": float(res["edelay"][0]) if res["edelay"] else 0.0,
                "vbat": int(res["vbat"][0].split()[0]) if res["vbat"] else None,
                "shadow": dict(self.shadow),
                "ms": round((time.monotonic() - t0) * 1000),
            }
        except (ValueError, IndexError, KeyError) as e:
            raise DeviceError(f"unexpected device response: {e}") from e

    def device_info(self):
        with self.priority():
            thr, vbo, vbat = self._exchange(["threshold", "vbat_offset", "vbat"])
        threshold = next((int(ln.split(":")[1]) for ln in thr if ln.startswith("current:")), None)
        return {
            "ok": True, "port": self.port, "ports": self.detect(), "ident": self.ident,
            "threshold": threshold,
            "vbat_offset": int(vbo[0]) if vbo and vbo[0].lstrip("-").isdigit() else None,
            "vbat": int(vbat[0].split()[0]) if vbat else None,
            "shadow": dict(self.shadow),
        }


VNA: NanoVNA  # set in main()


class Handler(BaseHTTPRequestHandler):
    server_version = "NanoVNAWeb/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # keep the console quiet during polling
        pass

    def _send(self, code, body: bytes, ctype: str, extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, allow_nan=False).encode(), "application/json")

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 65536:
            raise ValueError("request too large")
        return json.loads(self.rfile.read(n) or b"{}") if n else {}

    def _static(self, path):
        rel = "index.html" if path in ("", "/") else path.lstrip("/")
        full = os.path.normpath(os.path.join(STATIC_DIR, rel))
        if not full.startswith(STATIC_DIR + os.sep) or not os.path.isfile(full):
            return self._send(404, b"not found", "text/plain")
        with open(full, "rb") as f:
            body = f.read()
        self._send(200, body, MIME.get(os.path.splitext(full)[1].lower(), "application/octet-stream"))

    def _dispatch(self, fn):
        try:
            fn()
        except (ValueError, json.JSONDecodeError) as e:
            self._json({"ok": False, "error": str(e)}, 400)
        except DeviceError as e:
            self._json({"ok": False, "error": str(e), "connected": VNA.connected}, 503)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}

        def run():
            if u.path == "/api/poll":
                self._json(VNA.poll(s21=q.get("s21", "1") == "1", markers=q.get("markers", "1") == "1"))
            elif u.path == "/api/info":
                self._json(VNA.device_info())
            elif u.path == "/api/capture":
                self._send(200, VNA.capture(), "application/octet-stream")
            elif u.path == "/api/ports":
                self._json({"ok": True, "ports": [
                    {"device": p.device, "desc": p.description,
                     "nanovna": (p.vid, p.pid) in NANOVNA_IDS} for p in list_ports.comports()],
                    "current": VNA.port})
            else:
                self._static(u.path)
        self._dispatch(run)

    def do_POST(self):
        u = urlparse(self.path)

        def run():
            body = self._body()
            if u.path == "/api/cmd":
                lines = body.get("cmds") or [body.get("cmd", "")]
                if not isinstance(lines, list) or not all(isinstance(x, str) for x in lines):
                    raise ValueError("cmd must be a string or cmds a list of strings")
                out = VNA.commands(lines)
                self._json({"ok": True, "out": out, "shadow": dict(VNA.shadow)})
            elif u.path == "/api/cal":
                slot = body.get("slot")
                cal = VNA.cal_step(str(body.get("step", "")), int(slot) if slot is not None else None)
                self._json({"ok": True, "cal": cal, "shadow": dict(VNA.shadow)})
            elif u.path == "/api/single":
                self._json(VNA.single(s21=bool(body.get("s21", True)), markers=bool(body.get("markers", True))))
            elif u.path == "/api/connect":
                VNA.connect(body.get("port") or None)
                self._json({"ok": True, "port": VNA.port, "ident": VNA.ident})
            else:
                self._json({"ok": False, "error": "not found"}, 404)
        self._dispatch(run)


def main():
    global VNA
    ap = argparse.ArgumentParser(description="NanoVNA web control")
    ap.add_argument("--port", help="serial port (default: auto-detect NanoVNA 0483:5740)")
    ap.add_argument("--host", default="127.0.0.1", help="bind address (0.0.0.0 = reachable from LAN)")
    ap.add_argument("--http-port", type=int, default=8765)
    ap.add_argument("--open", action="store_true", help="open the UI in the default browser")
    args = ap.parse_args()

    VNA = NanoVNA(args.port)
    try:
        VNA.connect()
        print(f"Connected: {VNA.port}  {VNA.ident['board']}  fw {VNA.ident['version']}")
    except DeviceError as e:
        print(f"Warning: {e} - will retry when the UI connects")

    httpd = ThreadingHTTPServer((args.host, args.http_port), Handler)
    httpd.daemon_threads = True
    url = f"http://{'127.0.0.1' if args.host in ('0.0.0.0', '') else args.host}:{args.http_port}/"
    print(f"NanoVNA web UI: {url}   (Ctrl+C to stop)")
    if args.open:
        webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        VNA.close()


if __name__ == "__main__":
    main()
