"""Capture and plot three uncalibrated NanoVNA-H S11 sweeps."""

import argparse
from pathlib import Path

import matplotlib
import numpy as np
import pynanovna
from scipy.signal import find_peaks

matplotlib.use("Agg")
import matplotlib.pyplot as plt


FREQUENCIES = np.linspace(10_000, 249_990_000, 101, dtype=int)
HEADER = "freq_hz,re0,im0,re1,im1,re2,im2"


def capture(port):
    interfaces = pynanovna.get_interfaces()
    index = next((i for i, iface in enumerate(interfaces) if iface.port == port), None)
    if index is None:
        raise ValueError(f"No NanoVNA detected on {port}")
    instrument = pynanovna.VNA(vna_index=index, logging_level="critical")
    try:
        hardware = instrument.vna
        if hardware.name != "NanoVNA-H" or hardware.sweep_method != "scan":
            raise ValueError("This capture procedure requires a NanoVNA-H with scan firmware")
        count = FREQUENCIES.size
        hardware.datapoints = count
        traces = []
        for i in range(3):
            reply = list(hardware.exec_command(f"scan {FREQUENCIES[0]} {FREQUENCIES[-1]} {count}"))
            if reply or not np.array_equal(hardware.read_frequencies(), FREQUENCIES):
                raise ValueError(f"Sweep {i + 1} did not match the requested grid: {reply[:3]}")
            trace = np.array([
                complex(*map(float, line.split()))
                for line in hardware.exec_command("data 0")
            ])
            if trace.size != count or not np.isfinite(trace).all():
                raise ValueError(f"Sweep {i + 1} returned incomplete or invalid S11")
            traces.append(trace)
        return np.stack(traces, axis=1)
    finally:
        instrument.iface.close()


def read_reference(path):
    rows = np.loadtxt(path, delimiter=",", skiprows=1)
    if rows.shape != (FREQUENCIES.size, 7) or not np.array_equal(rows[:, 0], FREQUENCIES):
        raise ValueError(f"{path}: expected three sweeps on the experiment frequency grid")
    if not np.isfinite(rows).all():
        raise ValueError(f"{path}: non-finite sweep data")
    return rows[:, 1::2] + 1j * rows[:, 2::2]


def plot_traces(captures, output):
    nfft = 4096
    taper = (1 + np.cos(np.linspace(0, np.pi, FREQUENCIES.size))) / 2
    delay_ns = np.arange(nfft) * 1e9 / (nfft * (FREQUENCIES[1] - FREQUENCIES[0]))
    mask = delay_ns <= 45
    fig, ax = plt.subplots(figsize=(8, 4), layout="constrained")
    reflections = []
    for label, traces in captures:
        median = np.median(traces.real, axis=1) + 1j * np.median(traces.imag, axis=1)
        spectrum = median * taper
        spectrum[0] = spectrum[0].real  # Approximate the 10 kHz point as DC.
        curve = np.fft.irfft(spectrum, n=nfft) * nfft / (2 * taper.sum() - 1)
        peaks = find_peaks(np.abs(curve))[0]
        peaks = peaks[(delay_ns[peaks] >= 5) & (delay_ns[peaks] <= 40)]
        strongest = sorted(peaks, key=lambda k: abs(curve[k]), reverse=True)[:3]
        print(f"{label}: S11 at 10 kHz {median[0]:+.4f}")
        if strongest:
            reflections.extend(
                (label, str(rank), f"{delay_ns[k]:.1f}", f"{curve[k]:+.3f}")
                for rank, k in enumerate(strongest, start=1)
            )
        else:
            reflections.append((label, "-", "-", "No peaks"))
        ax.plot(delay_ns[mask], curve[mask], label=label)
    ax.set(
        xlabel="Round-trip delay from VNA port (ns)",
        ylabel="Normalized impulse response",
        title="Uncalibrated NanoVNA S11",
    )
    ax.axhline(0, color="gray", linewidth=0.6)
    ax.grid(alpha=0.25)
    ax.legend()
    with output.open("xb") as file:
        fig.savefig(file, format="png", dpi=160)
    plt.close(fig)
    print_reflection_table(reflections)


def print_reflection_table(reflections):
    header = ("Trace", "Rank", "Round-trip delay (ns)", "Normalized response")
    rows = [header, *reflections]
    widths = [max(map(len, column)) for column in zip(*rows)]
    print("\nReflections (up to 3 strongest per trace, 5-40 ns from the VNA port)")
    for i, (label, *values) in enumerate(rows):
        print(" | ".join([label.ljust(widths[0]), *(
            value.rjust(width) for value, width in zip(values, widths[1:])
        )]))
        if i == 0:
            print("-+-".join("-" * width for width in widths))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", default="COM4")
    parser.add_argument("--output", type=Path, required=True, help="Output basename, without extension")
    parser.add_argument("--reference", type=Path, action="append", default=[], help="CSV to overlay; repeatable")
    parser.add_argument("--confirm-deenergized", action="store_true", required=True,
                        help="Confirm the sample is isolated from mains/controller and verified de-energized")
    args = parser.parse_args()
    raw, plot = (Path(f"{args.output}{ext}") for ext in (".csv", ".png"))
    if raw.exists() or plot.exists():
        parser.error(f"An output already exists for {args.output}")
    if not raw.parent.is_dir():
        parser.error(f"Create the output directory first: {raw.parent}")
    try:
        references = [(path.stem, read_reference(path)) for path in args.reference]
        traces = capture(args.port)
        rows = np.column_stack((FREQUENCIES, *(part for z in traces.T for part in (z.real, z.imag))))
        with raw.open("x") as file:
            np.savetxt(file, rows, delimiter=",", fmt=["%d"] + ["%.17g"] * 6, header=HEADER, comments="")
        plot_traces([*references, (args.output.name, traces)], plot)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(f"Saved {raw} and {plot}")


if __name__ == "__main__":
    main()
