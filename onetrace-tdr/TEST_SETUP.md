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

## Cable connection (as reported)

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
