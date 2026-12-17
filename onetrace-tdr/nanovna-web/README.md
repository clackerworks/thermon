# NanoVNA Web Control

Compact, touch-friendly browser UI for the **NanoVNA / NanoVNA-H** (0.4.x firmware USB shell),
designed for small screens (phones, 3.5"–7" displays, 480×320 and up) in portrait or landscape.

## Run

```powershell
pip install -r requirements.txt     # pyserial
python server.py --open             # auto-detects the NanoVNA (USB 0483:5740), serves http://127.0.0.1:8765
```

Or double-click `start.bat`.

| Option | Default | Meaning |
| --- | --- | --- |
| `--port COM4` | auto-detect | Serial port of the NanoVNA |
| `--http-port 8765` | 8765 | Web server port |
| `--host 0.0.0.0` | 127.0.0.1 | Bind address. Use `0.0.0.0` to open the UI from a phone/tablet on your LAN (`http://<pc-ip>:8765`). There is **no authentication**: anyone who can reach the port can control the VNA. |
| `--open` | off | Open the UI in the default browser |

Only one program can own the serial port: close NanoVNA-Saver etc. while the server runs.

## Using the UI

* **Header**: connection dot, battery, `TD` (time domain) and `C` (calibration; green = applied) badges,
  ⏸/▶ run/pause, `1×` single sweep, chart view (AUTO / RECT / SMITH / SPLIT), ▾ hide/show the panel.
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
| TDR | transform on/off, lowpass impulse/step/bandpass, window, velocity factor (readout only), electrical delay | `transform …`, `edelay` |
| SYS | port, drive power, CW generator, harmonic threshold, vbat offset, S1P/S2P/CSV/PNG export, save config, touch cal, reset, DFU, clear config; advanced: IF offset, sample mode, codec port/gain, stat/threads/info | `power`, `freq`, `threshold`, `vbat_offset`, `saveconfig`, `touchcal`, `reset`, `clearconfig`, `offset`, `sample`, `port`, `gain`, … |
| LCD | mirror of the device screen (manual or auto refresh), save PNG | `capture` |
| >_ | raw shell console with history (↑/↓) | any |

Values accept SI suffixes: `145.5M`, `10k`, `1.2G`, scale `1n` (delay), E-delay `150` (ps) or `1.5n`.

## Notes and firmware limitations (0.4.x)

* 101 points, 10 kHz–1.5 GHz. Each `data` read waits for a sweep to finish, so the display updates about once per
  sweep. S21 is only read when an S21 trace is shown.
* Transform state, drive power and sample mode cannot be read back from the firmware; the UI shows the last value
  set through this server (unknown until then).
* Calibration steps wait for a fresh sweep after you press the button, and are measured with correction off.
  **Reset** also sets E-delay 0 and transform off. After **Done**, save to a slot: the firmware re-interpolates
  calibration from the last saved slot whenever the sweep range changes or a sweep is resumed.
* **Single** (`scan`) leaves the sweep paused; press ▶ to resume.
* `test`, `touchtest` and `exit` are blocked because they never return to the prompt.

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
