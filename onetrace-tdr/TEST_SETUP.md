# NanoVNA initial test setup (OneTrace Concept 8: FDR)

Captured: 2026-12-14 09:45 CST (UTC-06:00)

Related Confluence pages:

- [OneTrace Concept 8: FDR](https://thermon.atlassian.net/wiki/spaces/~712020cf7fa701ce6241c890bc9d7d25775b77/pages/4991582223/OneTrace+Concept+8+FDR)
- [NanoVNA heat-trace bench connection (whiteboard)](https://thermon.atlassian.net/wiki/spaces/~712020cf7fa701ce6241c890bc9d7d25775b77/whiteboard/5001347082)

## Instrument

| Item | Value |
|------|-------|
| Device | NanoVNA-H (STM32F072, ChibiOS 4.0.0) |
| Firmware | 0.4.5-4-g96e7efe (build Jan 18 2020) |
| USB | VID:PID 0483:5740, enumerates as `USB Serial Device (COM4)` |
| Range at power-up | 10 kHz to 249.99 MHz, 101 points |

### CH0 reflection block diagram

![NanoVNA-H CH0 reflection measurement chain](images/nanovna-ch0-reflection-block-diagram.png)

Signal path for the HTSX VF/TDR measurements: synthesizer, bridge, mixers,
codec and MCU; the lead, PCB adapter and cable; the reflections seen at CH0;
and the PC processing (SOL correction, windowed IFFT, envelope peaks, VF).
NanoVNA-H internals follow the published design and were not verified on this
unit. Graphics canvas scene:
[nanovna-ch0-reflection-block-diagram.json](images/nanovna-ch0-reflection-block-diagram.json).

## Host software

- Python 3.14 virtual environment at `.venv` (git-ignored).
- `pynanovna` 1.1.0 installed with dependencies (numpy, scipy, matplotlib, pyserial).
- Set up from the repo root:

  ```powershell
  py -3.14 -m venv .venv
  .\.venv\Scripts\python.exe -m pip install pynanovna
  ```

- Quick device check:

  ```powershell
  .\.venv\Scripts\python.exe -m serial.tools.list_ports -v
  ```

## Local web interface

For the local browser interface, run this from the repo root, then open
`http://127.0.0.1:8765`:

```powershell
.\.venv\Scripts\python.exe .\onetrace-tdr\nanovna_web.py
```

Select **Demo** for synthetic traces or a detected USB port for an instrument
sweep. Both plots and the CSV come from the same forward sweep (S11 and S21);
S12 and S22 require reversing the device under test. To enable the optional
CH0 correction, start the server with `--cal "path\to\file.cal"` and select
the correction in the UI. Use the same instrument settings, frequency grid,
and reference plane as the calibration. It does not correct S21. Stop the
server with Ctrl+C. Opening the page does not start a sweep.

After a sweep, choose **TDR (S11 reflection)** to view round-trip delay from
the measurement reference plane. Use **Mark strongest echo** or move the marker
manually, and enter a velocity factor to estimate one-way distance. A direct
CH0 calibration leaves any feedline delay in the trace. The windowed transform
uses the measured bandwidth: near-DC sweeps show signed echoes, and higher
start frequencies show the reflection envelope without polarity. The browser
does not launch another sweep when switching views.

To measure a change, click **Capture baseline** with the sample in its reference
condition. Keep the fixture and feedlines in place, change only the condition
under test, and click **Run single sweep**. The UI shows **Current - baseline**
when the source, calibration setting, and frequency points match exactly. It
subtracts complex S11 and S21 before plotting, so the TDR view shows the S11
residual rather than a difference between two plotted magnitudes. Use **Trace
data** to switch between the current sweep, the baseline, and the difference.
CSV export follows that selection. The baseline stays in the tab until you
replace it, clear it, or reload the page; export it before reloading if needed.

For live updates, choose a **Pause between sweeps** and click **Start
continuous sweep**. The first sweep starts immediately; each subsequent sweep
waits for the previous one to finish, then pauses for the selected time. A
matching baseline can be used throughout the run. **Stop continuous sweep**
lets any sweep already in progress finish and leaves the last result on
screen. CSV export saves the displayed trace, not a history of the run.

Choose **TDR waterfall (S11)** to see up to 60 sweeps with round-trip delay on
the horizontal axis and the newest sweep at the top. Select **Current -
baseline** to compare every retained sweep with the active baseline. Color
shows normalized response; enter a **Color full scale** to hold the scale
constant between updates, or leave it blank for auto scaling. The waterfall
starts a new history when the source, calibration, or frequency grid changes.
It is kept only in the current tab and can be reset with **Clear waterfall**.

## Cable connection (as reported)

```
NanoVNA-H                         Heat-trace cable

CH0 center  --------------------  Conductor 1
CH0 shield  --------+
                    +-----------  Braid (common reference)
CH1 shield  --------+
CH1 center  --------------------  Conductor 2
```

- S11 (CH0): conductor 1 relative to braid.
- S21 (CH0 to CH1): transfer from conductor 1 to conductor 2, both braid-referenced.
- Not a differential conductor-1-to-conductor-2 measurement. Port shields share
  the instrument ground; the ports are not galvanically isolated.
- Cable length, far-end termination, and connection locations were not recorded.
- **De-energized only:** isolate the cable from mains/controller and verify absence
  of voltage before connecting. Never connect the NanoVNA to energized heat-trace wiring.

### SMA/PCB interface (2026-12-15)

![HTSX sample on the two-SMA PCB adapter, CH0 lead to conductor 1](images/htsx-sma-pcb-interface-20261215.png)

- Hand-cut copper-clad board with two edge-mount SMAs; isolation cuts give each
  SMA its own centre trace with ground copper on both sides.
- Conductor 1 to the right SMA (CH0 via the black lead); conductor 2 to the left
  SMA, left open during the VF runs. CH1 disconnected.
- Braid split into two twisted pigtails arched over to the outer ground pads.
- The exposed bus wires, pigtails and traces are roughly 1 in of uncontrolled
  line, consistent with the ~0.45 ns intercept in the 900 MHz length fit.
- Possible improvements: strap the braid flat to the ground copper on both sides,
  keep the bare conductors short, and terminate the unused SMA (50 ohm or
  shorted to braid) and record which.

## Results so far

1. **Detection:** `pynanovna` identified COM4 as a NanoVNA-H.
2. **Test sweep (~09:17):** one 101-point sweep, 10 kHz to 249.99 MHz, returned
   finite S11/S21 data. **Uncalibrated** - not usable as measurement data.

## Next steps

- Record cable sample details: type/family, length, far-end termination, and
  where the leads attach.
- Run SOL (short/open/load) calibration at the cable interface (CH0) and, for S21,
  a through calibration, before recording any data.
- Choose sweep span and step from the target spatial resolution and unambiguous
  range (see Concept 8 page), then capture a baseline sweep and save the raw data.
- Follow the Concept 8 test plan: externally heat a known section, compare with
  reference pipe RTDs, and repeat over several heat/cool cycles.
