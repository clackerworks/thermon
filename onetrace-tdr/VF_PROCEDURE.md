# Heat-trace velocity factor (VF) measurement procedure

This procedure measures the propagation velocity factor of a heat-trace sample
(conductor to braid) with a NanoVNA-H by timing reflections in a calibrated,
swept S11 measurement. It reproduces the
[2026-12-15 900 MHz retest](TDR_EXPERIMENT.md#2026-12-15-900-mhz-calibrated-retest)
using [`nanovna_vf.py`](nanovna_vf.py).

## Safety

- Disconnect every sample from mains and the controller and verify it is
  de-energized before connecting it to the NanoVNA. Heat-trace circuits operate
  at line voltage; the NanoVNA input is not rated for it.
- Leave CH1 disconnected. Both port shields share the instrument ground.
- Keep the local NanoVNA web interface idle while running the script; only one
  program can use COM4 at a time.

## Equipment

- NanoVNA-H with scan firmware on COM4, run from the repo's `.venv`.
- SMA open, short and 50 ohm load calibration standards.
- The test lead and SMA/PCB interface used for the samples. Do not change
  them between the lead reference and the sample captures. See the photo and
  notes in [TEST_SETUP.md](TEST_SETUP.md#sma-pcb-interface-2026-12-15).
- Two or more samples of known length, measured by tape from the PCB pads to
  the cut end. Prepare each end the same way (strip length and fan-out).

## Settings and why

| Setting | Value | Reason |
|---|---|---|
| Span | 10 kHz to 900 MHz, 101 points | About 1.1 ns two-echo resolution. At 250 MHz (about 4 ns) the cable-entry and far-end echoes of a 26 in sample overlap and read about 13% long. |
| Round-trip window | About 111 ns (1 / 9 MHz step) | Covers the far-end echo of samples up to about 13 ft at VF 0.58. Later echoes wrap around. |
| Repeats | 3 sweeps per state, median used | Harmonic mode above about 300 MHz is noisier; repeats agreed within 0.03 ns. |
| Calibration | Open, short, load at the CH0 connector | Reference plane at CH0; the lead is measured separately. |
| Timing | Envelope peak (Hann window) | The signed low-pass peak shifts with termination and pulse broadening on long samples. |
| Far end | Open | At 250 MHz, open and short gave the same envelope VF within 0.6%; a short is needed only to identify the far-end echo by its polarity reversal. |

## Steps

Run from the repo root. Replace `OUT` with an existing directory for
captures, for example the session files directory.

1. **Calibrate CH0.** Remove the lead. Fit each standard directly on CH0 and
   capture it, then build the calibration file:

   ```powershell
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py --out-dir OUT standard open
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py --out-dir OUT standard short
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py --out-dir OUT standard load
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py --out-dir OUT --cal OUT\nanovna_ch0_sol_900mhz.cal build-cal
   ```

   At 10 kHz the open should read about 1, the short about 1 at 180 degrees,
   and the load about 0. `build-cal` prints the corrected error of each
   standard; it should be near zero. That only checks the arithmetic, not the
   standards.

2. **Lead reference.** Connect the test lead and SMA/PCB to CH0 with the pads
   open and no cable attached. Capture it:

   ```powershell
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py --out-dir OUT --cal OUT\nanovna_ch0_sol_900mhz.cal capture lead_pcb_open --confirm-deenergized
   ```

   Expect one strong peak near 2.1 ns with S11 at 10 kHz near +1. If S11 is
   near 0 across the sweep, the load standard is still connected.

3. **Samples.** For each sample, connect conductor 1 to the signal pad and the
   braid to ground, with the far end open and the conductors not touching each
   other or the braid. Confirm it is isolated and de-energized, then capture it
   with a label that includes the length:

   ```powershell
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py --out-dir OUT --cal OUT\nanovna_ch0_sol_900mhz.cal capture heattrace_26p25in_c1_open --confirm-deenergized
   ```

   Each capture shows the cable-entry reflection (about 2.7-3.1 ns) and the
   far-end echo. Check that the far-end echo is clearly above the noise; it
   weakens with length (0.256 at 26.25 in, 0.014 at 158 in).

4. **Analyze.** Pass each sample capture with its tape length in inches:

   ```powershell
   .\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_vf.py analyze --lead OUT\lead_pcb_open_sol900_...csv OUT\heattrace_26p25in_..._sol900_...csv=26.25 OUT\heattrace_86p25in_..._sol900_...csv=86.25
   ```

## Calculations

All delays are round trip, in ns, from the calibrated CH0 port.

- **VF per sample:** `VF = 2 * L / (c * (t_far - t_entry))`, where `L` is
  the tape length, `t_far` is the far-end envelope peak and `t_entry` is the
  cable-entry reflection. Measuring from each sample's own entry reflection
  removes differences in how its end was prepared.
- **Length fit (two or more samples):** fit `t_far = a * L + b`. Then
  `VF = 2 / (c * a)`, and `b` minus the lead reference is the fixed
  connection delay. The residuals show how well length can be predicted.
- **Length of an unknown sample:** `L = VF * c * (t_far - t_entry) / 2`,
  using a VF measured with the same span, calibration and timing method.

## Reference results (2026-12-15)

| Sample | Entry | Far end | VF from entry |
|---|---:|---:|---:|
| 26.25 in | 2.75 ns | 10.40 ns | 0.581 |
| 86.25 in | 2.80 ns | 27.97 ns | 0.581 |
| 158 in | 3.07 ns | 49.45 ns | 0.577 |

The fit gave VF 0.572 and a 0.45 ns connection delay after the 2.09 ns lead
reference, with every sample within 0.15 ns (about 0.5 in). A repeat capture
of the 158 in sample read 49.44 ns.

## Limitations

- VF depends on the sweep band: about 0.58 at 900 MHz and about 0.555 at
  250 MHz. Do not mix a VF from one span with delays from another.
- Samples much longer than about 13 ft may lose the far-end echo at 900 MHz
  and need a lower top frequency, at the cost of resolution.
- Results so far cover conductor 1 to braid on three samples at room
  temperature. Conductor-to-conductor and temperature effects are not
  characterized.
