"""Measure heat-trace velocity factor (VF) with a SOL-calibrated NanoVNA-H CH0 sweep.

See VF_PROCEDURE.md for the bench procedure. Subcommands:
  standard {open,short,load}  capture a calibration standard on CH0
  build-cal                   build a pynanovna CH0 SOL file from the standards
  capture LABEL               capture three corrected sweeps of a lead or sample
  analyze CSV=LENGTH_IN ...   report echoes, VF per sample, and a length fit
"""

import argparse
from datetime import datetime
from pathlib import Path

import numpy as np
from pynanovna.calibration.calibration import Calibration
from scipy.signal import find_peaks

from nanovna_web import acquire

START, STOP, POINTS, SWEEPS = 10_000, 900_000_000, 101, 3
NFFT = 32768
C = 299_792_458.0
INCH = 0.0254


def sweeps(port):
    traces = []
    for _ in range(SWEEPS):
        f, s11, _ = acquire(port, START, STOP, POINTS)
        traces.append(s11)
    return f, np.array(traces)


def median(z):
    return np.median(z.real, axis=0) + 1j * np.median(z.imag, axis=0)


def save(path, f, z):
    header = "freq_hz," + ",".join(f"re{i},im{i}" for i in range(len(z)))
    with path.open("x") as out:
        np.savetxt(out, np.column_stack([f, *(p for s in z for p in (s.real, s.imag))]),
                   delimiter=",", header=header, comments="", fmt=["%d"] + ["%.17g"] * (2 * len(z)))


def load(path):
    rows = np.loadtxt(path, delimiter=",", skiprows=1)
    if rows.shape[1] < 3 or rows.shape[1] % 2 == 0 or not np.isfinite(rows).all():
        raise ValueError(f"{path}: expected freq_hz followed by re/im column pairs")
    return rows[:, 0].astype(int), (rows[:, 1::2] + 1j * rows[:, 2::2]).T


def standard_path(out_dir, name):
    return out_dir / f"nanovna_ch0_{name}_900mhz.csv"


def build_cal(out_dir, cal_path):
    data = {name: load(standard_path(out_dir, name)) for name in ("short", "open", "load")}
    f = data["open"][0]
    if not all(np.array_equal(f, v[0]) for v in data.values()):
        raise ValueError("Calibration standards use different frequency grids")
    lines = ["# Calibration data for pynanovna",
             f"! NanoVNA-H CH0 one-port SOL at the CH0 connector; {datetime.now():%Y-%m-%d}.",
             f"! {START} Hz to {STOP} Hz, {POINTS} points; median of {SWEEPS} raw sweeps per standard.",
             "# Hz ShortR ShortI OpenR OpenI LoadR LoadI"]
    meds = {name: median(z) for name, (_, z) in data.items()}
    for i, hz in enumerate(f):
        values = (meds["short"][i], meds["open"][i], meds["load"][i])
        lines.append(f"{int(hz)} " + " ".join(repr(float(p)) for v in values for p in (v.real, v.imag)))
    with cal_path.open("x") as out:
        out.write("\n".join(lines) + "\n")
    cal = load_cal(cal_path, f)
    for name, ideal in (("open", 1), ("short", -1), ("load", 0)):
        error = np.max(np.abs(cal.correct11(meds[name], f) - ideal))
        print(f"{name}: max |corrected - ideal| {error:.1e}")


def load_cal(cal_path, f):
    cal = Calibration()
    cal.load(str(cal_path))
    cal.calc_corrections()
    if not np.array_equal(cal.dataset.frequencies(), f):
        raise ValueError("Calibration frequency grid does not match the sweep")
    return cal


def envelope(f, s):
    """Hann-windowed inverse transform magnitude versus round-trip delay (ns)."""
    window = np.hanning(f.size)
    env = np.abs(np.fft.ifft(s * window, NFFT)) * NFFT / window.sum()
    return np.arange(NFFT) * 1e9 / (NFFT * (f[1] - f[0])), env


def strongest(t, env, lo, hi):
    idx = [k for k in find_peaks(env)[0] if lo <= t[k] <= hi]
    if not idx:
        raise ValueError(f"No envelope peak between {lo:.1f} and {hi:.1f} ns")
    k = max(idx, key=lambda i: env[i])
    return t[k], env[k]


def analyze(items, lead_path, entry_max):
    lead = None
    if lead_path:
        f, z = load(lead_path)
        t, env = envelope(f, median(z))
        lead = strongest(t, env, 0.3, entry_max)[0]
        print(f"Lead open reference: {lead:.3f} ns")
    rows = []
    for spec in items:
        path, _, length = spec.rpartition("=")
        length = float(length)
        f, z = load(Path(path))
        t, env = envelope(f, median(z))
        entry, entry_amp = strongest(t, env, 0.3, entry_max)
        far, far_amp = strongest(t, env, entry + 2, t[-1] * 0.95)
        vf = 2 * length * INCH / (C * (far - entry) * 1e-9)
        extra = f"; minus lead {far - lead:.3f} ns" if lead is not None else ""
        print(f"{Path(path).name}: {length:g} in; entry {entry:.3f} ns ({entry_amp:.3f}); "
              f"far end {far:.3f} ns ({far_amp:.3f}){extra}; VF from entry {vf:.4f}")
        rows.append((length, far))
    if len(rows) >= 2:
        lengths, far = np.array(rows).T
        slope, intercept = np.polyfit(lengths, far, 1)
        residual = far - (slope * lengths + intercept)
        vf = 2 * INCH / (C * slope * 1e-9)
        print(f"Fit far end vs length: VF {vf:.4f}; intercept {intercept:.3f} ns from CH0"
              + (f" ({intercept - lead:.3f} ns after lead)" if lead is not None else "")
              + f"; max residual {np.max(np.abs(residual)):.3f} ns "
              f"({np.max(np.abs(residual)) * 1e-9 * C * vf / 2 / INCH:.2f} in)")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--port", default="COM4")
    parser.add_argument("--out-dir", type=Path, default=Path("."))
    parser.add_argument("--cal", type=Path, default=Path("nanovna_ch0_sol_900mhz.cal"))
    sub = parser.add_subparsers(dest="command", required=True)
    std = sub.add_parser("standard")
    std.add_argument("name", choices=("open", "short", "load"))
    sub.add_parser("build-cal")
    cap = sub.add_parser("capture")
    cap.add_argument("label")
    cap.add_argument("--confirm-deenergized", action="store_true", required=True,
                     help="Confirm the sample is isolated from mains/controller and verified de-energized")
    ana = sub.add_parser("analyze")
    ana.add_argument("items", nargs="+", metavar="CSV=LENGTH_IN")
    ana.add_argument("--lead", type=Path, help="Corrected capture of the open lead + PCB")
    ana.add_argument("--entry-max", type=float, default=6.0,
                     help="Latest round-trip delay (ns) for the lead/cable-entry reflection")
    args = parser.parse_args()
    if not args.out_dir.is_dir():
        parser.error(f"Create the output directory first: {args.out_dir}")
    try:
        if args.command == "standard":
            f, z = sweeps(args.port)
            path = standard_path(args.out_dir, args.name)
            save(path, f, z)
            m = median(z)
            print(f"Saved {path}; |S11| {abs(m[0]):.4f} at 10 kHz, {abs(m[-1]):.4f} at 900 MHz; "
                  f"max sweep spread {np.max(np.abs(z - m)):.4f}")
        elif args.command == "build-cal":
            build_cal(args.out_dir, args.cal)
            print(f"Saved {args.cal}")
        elif args.command == "capture":
            f, raw = sweeps(args.port)
            cal = load_cal(args.cal, f)
            z = np.array([cal.correct11(s, f) for s in raw])
            if not np.isfinite(z).all():
                raise ValueError("Non-finite corrected S11")
            path = args.out_dir / f"{args.label}_sol900_{datetime.now():%Y%m%d_%H%M%S}.csv"
            save(path, f, z)
            t, env = envelope(f, median(z))
            peaks = [(round(float(t[k]), 2), round(float(env[k]), 3)) for k in find_peaks(env)[0]
                     if env[k] >= 0.004 and t[k] < t[-1] * 0.95][:6]
            print(f"Saved {path}; S11 at 10 kHz {median(z)[0]:+.3f}; envelope peaks (ns, amplitude) {peaks}")
        else:
            analyze(args.items, args.lead, args.entry_max)
    except (OSError, ValueError, RuntimeError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
