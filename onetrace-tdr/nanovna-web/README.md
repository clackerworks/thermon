# NanoVNA Web Control

Compact, touch-friendly browser UI for the **NanoVNA / NanoVNA-H** (0.4.x and DiSlord 1.2.x firmware USB shell),
designed for small screens (phones, 3.5"–7" displays, 480×320 and up) in portrait or landscape.

## Run

### Linux

```bash
./start.sh                          # uses .venv (or python3 + pyserial), auto-detects /dev/ttyACM0
./start.sh --host 0.0.0.0           # also reachable from other devices on your LAN
```

Or manually:

```bash
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt   # pyserial (not "serial")
./.venv/bin/python server.py --open           # auto-detects the NanoVNA (USB 0483:5740), serves http://127.0.0.1:8765
```

If opening `/dev/ttyACM0` fails with permission denied, add your user to the `dialout` group and re-login:

```bash
sudo usermod -aG dialout "$USER"
```

### Windows

```powershell
pip install -r requirements.txt     # pyserial
python server.py --open             # auto-detects the NanoVNA (USB 0483:5740), serves http://127.0.0.1:8765
```

Or double-click `start.bat`.

| Option | Default | Meaning |
| --- | --- | --- |
| `--port /dev/ttyACM0` (`COM4`) | auto-detect | Serial port of the NanoVNA |
| `--http-port 8765` | 8765 | Web server port |
| `--host 0.0.0.0` | 127.0.0.1 | Bind address. Use `0.0.0.0` to open the UI from a phone/tablet on your LAN (`http://<pc-ip>:8765`). There is **no authentication**: anyone who can reach the port can control the VNA. |
| `--open` | off | Open the UI in the default browser |

Only one program can own the serial port: close NanoVNA-Saver etc. while the server runs.

## Using the UI

* **Header**: connection dot, battery, `TD` (time domain) and `C` (calibration; green = applied) badges,
  ⏸/▶ run/pause, `1×` single sweep, chart view (AUTO / RECT / SMITH / SPLIT / E-TDR), ▾ hide/show the panel.
* **Chart**: tap or drag to move the active marker; tap the y-axis labels to cycle which trace they belong to.
* **Readout**: every enabled marker with each trace's value; the active marker also shows S11 RL/SWR/Z/L-C/|Z| and S21 gain/phase. Tap a row to make that marker active.
* **Frequency bar**: tap to edit the sweep.
* **Tabs** (tap the active tab again to collapse the panel and enlarge the chart):

| Tab | Controls | Firmware commands |
| --- | --- | --- |
| SWP | start/stop/center/span/CW, band presets, span ÷2 ×2, shift, marker→center | `sweep …` |
| TRC | 4 traces: on/off, format (LogMag, Phase, Delay, Smith, Polar, Linear, SWR, Real, Imag, R, X), S11/S21, scale/div, ref position | `trace …` |
| MKR | 4 markers: active, on/off, slider and step, max/min search, marker→center/start/stop | `marker …`, `sweep …` |
| CAL | Reset → Open → Short → Load → Isoln → Thru → Done wizard, correction on/off, save/recall/interpolate slots 0–4 | `cal …`, `save`, `recall` |
| TDR | Enhanced TDR chart (see below); Device TDR: transform on/off, lowpass impulse/step/bandpass, window; velocity factor (distance readout), electrical delay; Display: chart view | `transform …`, `edelay` |
| SYS | port, drive power, CW generator, harmonic threshold, vbat offset, S1P/S2P/CSV/PNG export, save config, touch cal, reset, DFU, clear config; advanced: IF offset, sample mode, codec port/gain, stat/threads/info | `power`, `freq`, `threshold`, `vbat_offset`, `saveconfig`, `touchcal`, `reset`, `clearconfig`, `offset`, `sample`, `port`, `gain`, … |
| LCD | mirror of the device screen (manual or auto refresh), save PNG | `capture` |
| >_ | raw shell console with history (↑/↓) | any |

Values accept SI suffixes: `145.5M`, `10k`, `1.2G`, scale `1n` (delay), E-delay `150` (ps) or `1.5n`.

## Enhanced TDR

The **Enhanced TDR** chart view (TDR tab → **Show TDR chart**, Display → **Enhanced TDR**, or the header view button) computes time-domain
reflection in the browser from the frequency-domain S11 sweep, so the NanoVNA is used only as the
measurement front end. (The **Device TDR** controls below it drive the NanoVNA's own built-in transform
instead; selecting Transform **Time** leaves the Enhanced TDR chart and shows the device transform on the ordinary charts.) With the default **Hann** window it uses the same math as [`nanovna_vf.py`](../nanovna_vf.py) and
[`nanovna_tdr.py`](../nanovna_tdr.py). **Show** selects any combination of three panels, top to bottom:

* **Impulse** (signed): one-sided low-pass with a Hermitian spectrum, scaled so a full reflection is +1
  (open) or −1 (short).
* **Step (Ω)**: the running integral of the impulse response from just before 0 ns. A full reflection steps by
  1, so the step value s is the cumulative reflection coefficient. The panel plots it as impedance
  Z = 50 Ω · (1 + s) / (1 − s), with a dashed 50 Ω reference line. Values above the axis (for example past
  an open end) clip at the top. The axis tops out between 100 and 250 Ω. Cable loss and multiple
  reflections make the profile less accurate beyond the first large discontinuity.
* **Envelope** (dB): inverse-transform magnitude divided by the window sum, with 0 dB = full reflection for
  every window. Delays are timed from these envelope peaks, as in `nanovna_vf.py`.

Impulse and step are only available when the sweep starts near DC (start ≤ step/20, for example
10 kHz–900 MHz). Each panel needs about 75 px of height: on a short chart the step panel is dropped first,
then the impulse panel.

* **Window**: **Hann** (default, as in the Python scripts) or the device's Kaiser windows **Min** (β 0,
  rectangular), **Normal** (β 6) and **Max** (β 13). The envelope uses the window across the whole sweep,
  exactly as the firmware's bandpass mode (`numpy.kaiser(n, β)`). Impulse and step use the right half of a
  symmetric (2n − 1)-point window across 0…stop, mirrored to negative frequencies. Min resolves the closest
  reflections (pulses about 0.6 times as wide as Hann's), but its side-lobes (about −13 dB) show up as false
  peaks either side of strong reflections. Max is the smoothest, with pulses about 1.4 times as wide as Hann's.
* **Reflections**: envelope peaks at or above the **Peaks ≥** threshold are marked and listed
  below the chart with round-trip delay, one-way distance at the velocity factor, and amplitude |ρ| (linear and
  dB) with the polarity of the signed impulse. **Peak labels** and the **threshold line** can each be hidden
  independently; peaks are still listed below the chart. The horizontal axis can show round-trip **time** or
  one-way **distance** in metres or feet (using the velocity factor). Tap a listed reflection or the chart to
  place a cursor; tap the y-axis to clear it. With the step panel shown, the cursor readout also gives the
  impedance (or the step change when subtracting a baseline).
* **Live trace**: choose 1, 3, 5, 10 or 16 sweeps and a complex **median** (re and im separately) or **mean**.
  The median rejects outlier sweeps; the mean reduces uncorrelated noise. Pausing holds the selected
  calculation; **1×** adds one sweep and leaves the device paused. The history retains up to 16 sweeps and
  resets when the frequency grid, calibration status, E-delay, port or transform changes. Until the selected
  count has been acquired, the chart and stored trace use the sweeps currently available.
* **Stored traces**: **Store** keeps the current live trace under a label (for example the lead reference and
  each cable length) to overlay it on later sweeps. **Import…** loads `nanovna_vf.py`/`nanovna_tdr.py` capture
  CSVs (median of their `re0,im0,re1,im1,…` sweeps), CSVs with `s11_re,s11_im` columns (this UI and
  `nanovna_web.html`), and `.s1p`/`.s2p` files. Each stored trace can be shown/hidden, renamed (tap its label),
  deleted, or saved as a one-sweep `freq_hz,re0,im0` CSV for `nanovna_vf.py analyze`. Stored traces are kept in
  this browser's local storage.
* **Subtract** (baseline): choose a stored trace and every other displayed trace is shown as trace − baseline.
  The complex S11 of the baseline is subtracted point by point and the difference is then transformed, so
  reflections common to both (connectors, lead, cable entry) cancel and only what changed remains, with its
  delay, size and polarity (+ = toward open, − = toward short). This is the browser equivalent of a VNA's
  Data − Memory. A trace is refused (orange legend text) when its frequency grid differs from the baseline's, and
  when its calibration on/off state or E-delay differs where both are known (traces captured with **Store**
  record them; imported files do not). Stored traces themselves are unchanged; **Store** still saves the raw
  live measurement.
* **Range** is the plotted round-trip delay, capped at the alias-free 1/step (111 ns at 10 kHz–900 MHz);
  **Floor** is the bottom of the dB axis. Resolution is about 1/span (about 1.1 ns at 900 MHz) with the Hann
  window: finer with Min, coarser with Max.

Opening the **Enhanced TDR** chart sets the device transform to **Freq** so it receives the raw frequency
sweep. When the device transform is **Time**, the main browser chart reproduces the NanoVNA's impulse, step
or bandpass transform and window from raw S11/S21; the **LCD** tab shows the instrument's actual screen.
The firmware does not report its transform mode/window: if they were changed on the device, select the same
settings in the browser. Until known, the browser assumes the firmware defaults (Bandpass / Normal).
Calibrate (CAL tab) over the same sweep; the data is corrected by the device, whereas
`nanovna_vf.py capture` applies its own host calibration. Each trace is evaluated at 1200 delay points directly
from the frequency points, and peak delays are refined to well under 0.01 ns.

## Notes and firmware support (0.4.x & DiSlord 1.2.x)

* On connect, the server inspects `info` and `help` to auto-detect firmware capabilities:
  * **DiSlord 1.2.x**: enables IF bandwidth (`bandwidth`), smoothing (`smooth`), S21 offset (`s21offset`), TCXO (`tcxo`), on-device measurement mode (`measure`), extended trace formats (`|Z|`, `Z phase`, `Q`, `G/B/|Y|`, `Rp/Xp`, `Cs/Ls/Cp/Lp`, S21 series/shunt impedance), and readback of `power` and `offset`; hides removed 0.4.x-only commands (`cal in`, `sample`, `port`, `gain`, `stat`, `threads`) and works around the DiSlord 1.2.46 `sweep span`/`cw` command swap by issuing `sweep <start> <stop>`.
  * **0.4.x**: shows `cal in` interpolation and `sample`/`port`/`gain`/`stat`/`threads` diagnostics; drive power and sample mode cannot be read back and reflect the last value set through this server.
* 101 points (NanoVNA-H), 10 kHz–1.5 GHz. Each `data` read waits for a sweep to finish, so the display updates about once per
  sweep. S21 is only read when an S21 trace is shown (never in the TDR view).
* Transform state cannot be read back from the firmware; the UI shows the last value set through this server.
* Calibration steps wait for a fresh sweep after you press the button, and are measured with correction off.
  **Reset** also sets E-delay 0 and transform off. After **Done**, save to a slot: the firmware re-interpolates
  calibration from the last saved slot whenever the sweep range changes or a sweep is resumed.
* **Single** (`scan`) leaves the sweep paused; press ▶ to resume.
* `test`, `touchtest`, and `exit` are blocked because they never return to the prompt; `dump` and `scan_bin` are blocked because they stream raw binary output.

## HTTP API

| Method | Path | Body / query | Result |
| --- | --- | --- | --- |
| GET | `/api/poll` | `s21=0/1`, `markers=0/1` | sweep, frequencies, S11/S21 `[re, im]`, traces, markers, cal, edelay, vbat |
| GET | `/api/info` | | ident, threshold, vbat, vbat_offset, ports |
| GET | `/api/capture` | | 153600 bytes RGB565 (big-endian) 320×240 |
| GET | `/api/ports` | | serial ports |
| POST | `/api/cmd` | `{"cmd": "sweep"}` or `{"cmds": [...]}` | `{"out": [lines]}` |
| POST | `/api/cal` | `{"step": "open"}`, `{"step": "save", "slot": 0}` | cal status |
| POST | `/api/single` | `{"s21": true}` | like `/api/poll` after one `scan` |
| POST | `/api/connect` | `{"port": "COM4"}` | reconnect |
