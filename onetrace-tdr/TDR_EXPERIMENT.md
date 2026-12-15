# NanoVNA heat-trace TDR-style experiment

Captured: 2026-12-14 (CST)

## Objective

Check whether the NanoVNA S11 setup can distinguish an open from a short at the
far end of each heat-trace conductor, and whether both conductors give similar
results.

## Setup and method

- NanoVNA-H connected to the PC over USB (COM4), using `pynanovna` 1.1.0.
- Sample length: 26.5 in (0.6731 m).
- VNA-to-sample lead: 8 in (0.2032 m) RG-149 coax, SMA connectors at both
  ends.
- CH0 center connected to one heat-trace conductor; CH0 shield connected to
  the braid. CH1 disconnected.
- At the far end, the conductor under test was left open or shorted to the braid.
- Sample was isolated from mains and the controller and verified de-energized
  before the sweeps.
- Three sweeps were captured for each state at 101 points from 10 kHz to
  249.99 MHz (2.4998 MHz spacing). Leads and sweep settings were kept in place.
- The plots are low-pass, windowed inverse transforms of complex S11, with the
  10 kHz point treated approximately as DC. Reported echo values are normalized
  impulse-response values, not calibrated reflection coefficients or impedance.

## Results

| Conductor | Far-end state | Main echo | S11 real part at 10 kHz |
|---|---|---:|---:|
| 1 | Open | +0.605 at 11.2 ns | +0.996 |
| 1 | Short to braid | -0.610 at 11.8 ns | -0.993 |
| 2 | Open (repeat) | +0.603 at 11.4 ns | +0.997 |
| 2 | Short to braid | -0.613 at 11.9 ns | -0.993 |

The open-to-short change reversed the main echo polarity and the low-frequency
S11 sign on both conductors. The main-echo timing differed by 0.2 ns between
the open conductors and 0.1 ns between the shorted conductors; these differences
are too small to treat as resolved shifts at this setup's bandwidth. Repeat
sweeps within each state were closely grouped (median pairwise complex S11
difference about 0.00014-0.00017).

The first conductor 2 open capture differed from the later repeat: its 10 kHz
S11 real part was about +0.50 and its main echo was +0.501. The repeat returned
to about +0.997 and +0.603, respectively, consistent with conductor 1. The cause
of this one-time discrepancy was not determined.

## Interpretation and limitations

The open/short polarity reversal supports identifying the prominent
approximately 11-12 ns echo as the far-end termination response. Both
conductors behaved consistently on repeat. This is a useful setup check for
relative TDR-style comparisons, not a calibrated cable measurement.

The measured delay is referenced to the NanoVNA port and includes the coax
lead. Using the midpoint of the open/short main-echo delays (about 11.6 ns) and
subtracting an estimated 1.9-2.1 ns round-trip delay for 8 in of RG-149 gives
about 9.6 ns for the heat-trace cable. With the 0.6731 m sample length, this
implies a **working velocity-factor estimate of about 0.47**, with a rough
range of **0.45-0.49** when the observed echo timing spread and assumed lead
velocity factor are included.

The lead-delay estimate assumes an RG-149 velocity factor of 0.66-0.70; the
specific cable datasheet and its delay have not been independently checked.
This estimate also does not correct for residual instrument reference-plane,
connector, or launch effects. The earlier rough 0.58 estimate is superseded by
this estimate, but the heat-trace velocity factor is **still not confirmed**.
The instrument was uncalibrated, and no heated-cable or temperature-localization
test was performed. Frequency-domain transforms and zero-padding do not add
spatial resolution beyond that supported by the sweep bandwidth.

## Saved captures

The [capture script](nanovna_tdr.py) prints a table of the three strongest
reflections per trace in the 5-40 ns window, ranked by absolute response. The
table shows round-trip delay from the VNA port and signed normalized response.
The script also saves the raw CSV and plot PNG. Run it in the repo's Python
virtual environment with CH1 disconnected and the sample isolated and verified
de-energized:

```powershell
.\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_tdr.py --confirm-deenergized --output .\onetrace-tdr\conductor2_open
```

Use `--reference PATH` to overlay an existing CSV, and `--port` if the device
is not on COM4.

Raw CSV captures and plot overlays are session artifacts, not tracked in this
repository. Capture basenames:

- `tdr_s11_open_repeat_20261214_170919`
- `tdr_s11_shorted_repeat_20261214_171108`
- `tdr_s11_conductor2_open_20261214_171540` (initial differing capture)
- `tdr_s11_conductor2_open_repeat_20261214_171717`
- `tdr_s11_conductor2_short_20261214_171836`

Each basename has a `.csv` capture and a `.png` plot in the session files
directory.

## 2026-12-15 browser baseline check

- **Current hookup:** CH0 center to conductor 1, CH0 shield to braid, CH1
  disconnected. Keep the sample isolated from mains/controller and verified
  de-energized. The parts for conductor 1 to conductor 2 are not available.
- **Calibration:** Repeated open/short/50-ohm load directly on the NanoVNA
  CH0 connector, with the feedline removed. Saved and reloaded
  `nanovna_ch0_input_sol_20261215.cal` in the session files. It is an S11-only
  host correction for the 101-point, 10 kHz-249.99 MHz grid. It does not remove
  feedline delay when a lead is connected later and was not applied to the
  trace below.
- **Displayed comparison:** The browser showed one COM4 **Current - baseline**
  TDR trace from a 101-point sweep, with about a 4 ns bandwidth time scale.
  Visually, the signed normalized response was within roughly +/-0.00013
  across the displayed 0-50 ns round-trip window. This is a plot readout, not
  a repeatability bound or evidence of temperature sensitivity.
- **Next check:** With no localized heating fixture, capture a baseline and
  export several untouched repeat sweeps using the same fixture, frequency
  grid, and calibration setting. Compare their TDR residuals before testing
  temperature changes. No localized temperature test has been performed.

See [Test setup](TEST_SETUP.md#local-web-interface) for browser instructions.

## 2026-12-15 HTSX cross-section and DC model

[Thermon HTSX specification TEP0074, p. 1](https://content.thermon.com/pdf/us_pdf_files/TEP0074-HTSX-Spec.pdf#page=1)
lists nickel-plated copper bus wires (16 AWG, 1.3 mm2 each), a semiconductive
heating matrix, fluoropolymer dielectric insulation, nickel-plated copper
braid, and a fluoropolymer overjacket. The datasheet does not specify the
overall or layer dimensions. The sample measurements were **7.4 mm** between
bus-wire centers and **0.5 mm** from conductor 1's copper surface to the inside
of the braid. The second value is not a center-to-braid distance.

| Length | Bus-to-bus DC resistance | Estimated DC `G'` | Temperature |
|---|---:|---:|---|
| 26 in (0.6604 m) | 152.1 ohms | 9.96 mS/m | 24 C, uniform |
| 7.25 ft (2.2098 m) | 44.2 ohms | 10.24 mS/m | Not separately recorded |

With uniform conductance, an open far end, and negligible series bus-wire
resistance, `G'_DC = 1 / (R_bus * length)`. The 26 in reading gives
`G' * dx = 99.6 uS` for a 1 cm cell (a 10.0 kohm shunt resistor). It predicts
45.46 ohms at 7.25 ft for the same cable at the same temperature. The measured
44.2 ohms is 1.26 ohms (2.8%) lower. Use the actual 44.2 ohms as the longer
sample's DC baseline. The 26 in DC length is separate from the 26.5 in length
recorded for the earlier TDR test.

For the bus-to-bus mode, the characteristic impedance is
`Z0(f) = sqrt((R' + j*2*pi*f*L') / (G' + j*2*pi*f*C'))`, where the primed
parameters are per unit length. The PTC matrix contributes to `G'` between
the bus wires. The current conductor 1-to-braid hookup probes a different
mode and also depends on coupling to the braid and the state of conductor 2.
The DC readings do not establish `G'` in the sweep band, an RF `Z0`, or a
temperature response curve.

The [published diagram](https://thermon.atlassian.net/wiki/spaces/~712020cf7fa701ce6241c890bc9d7d25775b77/pages/4991582223/OneTrace+Concept+8+FDR)
shows the measured dimensions and bus-to-bus RLGC cell. It is not to scale.

## 2026-12-15 calibrated length retest

Repeated the open/short and length checks with the CH0 SOL calibration from the
[baseline check](#2026-12-15-browser-baseline-check) applied to S11 (10 kHz to
249.99 MHz, 101 points, three sweeps per state, identical within the reported
precision). Conductor 1 or 2 was tested against the braid with CH1 disconnected,
and each sample was isolated and verified de-energized. The samples attach
through an SMA connector and a 1 in PCB. Lengths were measured by tape.

Delays are round trip from the calibrated CH0 port. The envelope is the
magnitude of a Hann-windowed inverse transform; the signed response is the
low-pass transform used in the 2026-12-14 test. The open test lead measured
2.12 ns (+0.995) and is subtracted from each sample delay. It was not recorded
whether the PCB was attached during that lead measurement.

| Sample | Far end | Signed peak | Envelope peak | Envelope VF |
|---|---|---:|---:|---:|
| 26.25 in, conductor 1 | Open | +0.606 at 11.26 ns | 11.18 ns | 0.491 |
| 26.25 in, conductor 1 | Short | -0.613 at 11.79 ns | 11.13 ns | 0.494 |
| 26.25 in, conductor 2 | Open | +0.604 at 11.40 ns | 11.33 ns | 0.483 |
| 26.25 in, conductor 2 | Short | -0.615 at 11.94 ns | 11.33 ns | 0.483 |
| 86.25 in, conductor 1 | Open | +0.364 at 29.27 ns | 28.47 ns | 0.555 |
| 158 in (measured after the blind estimate), conductor 1 | Open | +0.270 at 51.54 ns | 50.27 ns | 0.556 |

- **Open versus short:** the far-end echo polarity reversed on both conductors.
  With envelope timing, open and short gave the same VF within 0.6%. The signed
  peak moved about 0.54 ns later when shorted, so it is used only to identify
  the termination.
- **Blind length check:** before the 158 in length was known, the 86.25 in
  envelope VF (0.555) predicted 157.6 in (-0.4 in, -0.25%). The signed peak
  at VF 0.54 predicted 157.5 in. A fixed connection delay fitted from the two
  shorter samples predicted 160.4-161.9 in and is rejected.
- **Long-sample fit:** the 86.25 in and 158 in envelope delays give VF 0.558
  and about 0.14 ns of fixed delay (signed peak: VF 0.546, about 0.38 ns).
  That fixed delay is consistent with the SMA and PCB, but two points do not
  establish it.
- **Short sample:** the 26.25 in envelope echo is about 0.95 ns later than the
  long-sample fit predicts (about 3 in). The likely cause is overlap with the
  connection reflection at this sweep's roughly 4 ns two-echo resolution,
  which is not yet confirmed. Echo-to-echo spacing gave VF about 0.48 for the
  short sample and 0.55 for the 86.25 in sample, so the lead delay is not the
  cause.
- **Working rule:** for samples of about 7 ft or longer, use the envelope
  peak, subtract 2.12 ns, and use VF about 0.555. This is based on two
  samples. Shorter samples need a wider calibrated sweep (up to 900 MHz,
  about 1.1 ns resolution) before using this rule.

This supersedes the 2026-12-14 VF estimate of about 0.47, which used an
estimated lead delay and the 26.5 in length recorded then; the same sample now
measures 26.25 in. The Concept 8 page also recorded a provisional 0.54 from an
earlier 7.25 ft measurement; the 86.25 in sample in this retest is consistent
with that.

Capture basenames (`.csv` and `.png` in the session files directory):

- `nanovna_open_test_lead_ch0_sol_20261215_184408`
- `nanovna_heattrace_26p25in_conductor1_open_ch0_sol_20261215_184709`
- `nanovna_heattrace_26p25in_conductor1_short_ch0_sol_20261215_184851`
- `nanovna_heattrace_26p25in_conductor2_open_ch0_sol_20261215_185102`
- `nanovna_heattrace_26p25in_conductor2_short_ch0_sol_20261215_185221`
- `nanovna_heattrace_86p25in_conductor1_open_ch0_sol_20261215_185706`
- `nanovna_heattrace_unknown_conductor1_open_ch0_sol_20261215_200601` (158 in)

## 2026-12-15 900 MHz calibrated retest

Recalibrated CH0 (open, short, 50 ohm load at the CH0 connector) over
10 kHz to 900 MHz, 101 points, about 9 MHz steps, and repeated the open-end
length test. Above about 300 MHz the NanoVNA-H uses harmonic mode, so raw
sweeps are noisier; repeats still agreed within 0.03 ns. The sweep covers
about 111 ns of round-trip time before echoes wrap around. Conductor 1 was
tested against the braid with CH1 disconnected; each sample was isolated and
verified de-energized. The lead with the SMA/PCB attached and the pads open
measured 2.09 ns, within 0.03 ns of the 250 MHz lead reference, so that
reference likely already included the PCB.

The wider sweep separates the reflection where the cable joins the PCB (the
cable-entry reflection, signed about -0.22 to -0.27, so the
conductor-to-braid impedance is well below 50 ohms) from the far-end echo.

| Sample | Cable-entry reflection | Far-end echo | Minus lead + PCB (2.09 ns) | VF from cable-entry reflection |
|---|---:|---:|---:|---:|
| 26.25 in | 2.75 ns | 10.40 ns (0.256) | 8.31 ns | 0.581 |
| 86.25 in | 2.80 ns | 27.97 ns (0.057) | 25.87 ns | 0.581 |
| 158 in | 3.07 ns | 49.45 ns (0.014) | 47.36 ns | 0.577 |

All times are envelope peaks, round trip from CH0.

- **Short-sample discrepancy:** the 26.25 in VF moved from 0.491 at 250 MHz
  to 0.535 from the lead reference and 0.581 from the cable-entry reflection.
  Its first-to-second echo spacing gives 0.551. Most of the 250 MHz error came
  from the connection and far-end echoes overlapping.
- **Three-length fit:** delay after the lead + PCB reference against tape
  length gives VF 0.572 and a 0.45 ns fixed connection delay. All three
  samples are within 0.15 ns of the line, about 0.5 in. Using VF 0.581 from
  the two shorter samples, the 158 in echo is predicted at 49.15 ns from its
  cable-entry reflection; it measured 49.45 ns (159.0 in, +0.6%).
- **Cable entry:** the entry reflection varies by sample (2.75-3.07 ns),
  probably because each end is prepared differently. Referencing each sample's
  own entry reflection removes that variation.
- **Frequency dependence:** VF is about 0.58 in this sweep and about 0.555 at
  250 MHz, consistent with a lossy line. Use a VF from the same span and
  timing method.
- **Timing method:** signed-peak VF drifts with length (0.523, 0.551, 0.547
  from the lead reference), and the 86.25 in signed echo spacing grew from
  26.85 to 27.10 ns, consistent with pulse broadening. Use the envelope peak
  for length.
- **Echo strength:** the far-end envelope echo fell from 0.256 to 0.057 to
  0.014. Cables much longer than about 13 ft may need a lower top frequency.

Calibration and capture files are in the session files directory:
`nanovna_ch0_input_sol_900mhz_20261215.cal` (with the open, short, and load
CSVs), `nanovna_lead_pcb_open_ch0_sol900_20261215_202821`,
`nanovna_heattrace_26p25in_conductor1_open_ch0_sol900_20261215_202912`,
`nanovna_heattrace_86p25in_conductor1_open_ch0_sol900_20261215_203215`, and
`nanovna_heattrace_158in_conductor1_open_ch0_sol900_20261215_203434`.
The first lead capture (`..._202700`) was taken with the 50 ohm load still on
CH0 and is not used.
