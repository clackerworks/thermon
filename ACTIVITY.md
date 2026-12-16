# OneTrace activity log

## 2026-12-14 07:50 CST (UTC-06:00) - Investigation review logged

- Reviewed the [OneTrace investigation](https://thermon.atlassian.net/wiki/spaces/~712020cf7fa701ce6241c890bc9d7d25775b77/pages/4991549441), system requirements SR-01 through SR-10, and the Pod concept ([OTR-4](https://thermon.atlassian.net/browse/OTR-4)). No Confluence or Jira changes were made.
- Recommended testing the Pod first for direct pipe-temperature sensing and reporting, with TDR/FDR evaluated separately for locating electrical changes. Compare against a conventional wired pipe RTD.
- Identified Gate 1 gaps: temperature accuracy and reporting thresholds are still TBD, reporting with the heater off or switching is unverified, controller use of received temperatures is unconfirmed, and the 20-year service-life target needs a qualification plan rather than a bench-test claim.
- Suggested next step: draft a one-page Pod test plan identifying the controller, cable family, reference RTD, equipment needed from Tim, and pass/fail criteria. No test results were recorded in the Pod concept page at the time of review.

## 2026-12-14 09:45 CST (UTC-06:00) - Initial NanoVNA setup for FDR (Concept 8)

- Reviewed Concepts 7 (TDR) and 8 (FDR). Both still need measurable pass/fail criteria (detectable temperature change, localization error, repeatability, cable families) before approaches can be compared.
- Installed `pynanovna` 1.1.0 in a repo-local `.venv`. The NanoVNA-H (firmware 0.4.5) was detected on COM4 and completed one uncalibrated test sweep.
- Bench connection: CH0 center to conductor 1, CH1 center to conductor 2, both shields to the braid. Diagram added as a whiteboard under the Concept 8 page.
- Details and next steps are in `onetrace-tdr/TEST_SETUP.md`.

## 2026-12-14 - NanoVNA open/short TDR-style check

- Captured repeatable, uncalibrated 101-point S11 sweeps (10 kHz-249.99 MHz) with CH1 disconnected and CH0 tested against both heat-trace conductors.
- Open ends produced a positive echo near 11.2-11.4 ns; shorting the tested conductor to braid at the far end produced a negative echo near 11.8-11.9 ns. The open/short response was consistent on both conductors.
- This confirms a useful relative setup check, not the cable velocity factor; the delay includes the coax leads. No thermal/localization test was performed.
- Detailed setup, measurements, caveats, and capture filenames are in `onetrace-tdr/TDR_EXPERIMENT.md`.
- Follow-up: with the 8 in RG-149 VNA lead and 26.5 in sample length recorded, the rough heat-trace velocity-factor estimate is 0.47 (about 0.45-0.49), assuming 0.66-0.70 for the lead. This remains unconfirmed pending a direct lead-delay/reference-plane measurement.

## 2026-12-15 09:20 CST (UTC-06:00) - NanoVNA baseline comparison

- Captured an open/short/50-ohm S11 calibration directly at CH0, with no feedline, and saved it as a host-side calibration. S21 was not calibrated.
- Added TDR, baseline subtraction, and axis units to the local web UI. The displayed COM4 current-minus-baseline trace stayed within roughly +/-0.00013 of normalized response over 0-50 ns, without host correction. This is one comparison, not a repeatability limit or a temperature result.
- Continue with conductor 1 to braid (CH1 disconnected). Conductor-to-conductor testing and localized heating are on hold for lack of parts and a heating fixture. See the [experiment follow-up](onetrace-tdr/TDR_EXPERIMENT.md#2026-12-15-browser-baseline-check).

## 2026-12-15 12:03 CST (UTC-06:00) - HTSX cross-section and DC model

- Recorded sample dimensions of 7.4 mm bus-to-bus center spacing and a 0.5 mm gap from conductor 1's copper surface to the inside of the braid. Verified 16 AWG (1.3 mm2) bus wires in the HTSX datasheet.
- Measured bus-to-bus DC resistance of 152.1 ohms on the 26 in sample at a uniform 24 C, and 44.2 ohms on the 7.25 ft sample. The longer reading was 2.8% below the inverse-length prediction. These readings estimate DC shunt conductance, not RF characteristic impedance.
- Published the revised cross-section and RLGC schematic on [OneTrace Concept 8: FDR](https://thermon.atlassian.net/wiki/spaces/~712020cf7fa701ce6241c890bc9d7d25775b77/pages/4991582223/OneTrace+Concept+8+FDR). See [measurement details and assumptions](onetrace-tdr/TDR_EXPERIMENT.md#2026-12-15-htsx-cross-section-and-dc-model).

## 2026-12-15 14:15 CST (UTC-06:00) - Calibrated TDR length retest

- With CH0 SOL correction, open and shorted far ends gave opposite echo polarity on both conductors of the 26.25 in sample. Envelope timing gave the same velocity factor (VF) for either termination within 0.6%.
- The 86.25 in sample gave an envelope VF of 0.555. Before its length was known, that VF predicted 157.6 in for a third sample; it measured 158 in (-0.25%).
- The 26.25 in sample reads about 0.95 ns late (VF about 0.49), probably because its far-end echo overlaps the connection reflection at the current 250 MHz span. Use envelope timing and VF about 0.555 for samples of about 7 ft or longer. See [the retest](onetrace-tdr/TDR_EXPERIMENT.md#2026-12-15-calibrated-length-retest).

## 2026-12-15 14:37 CST (UTC-06:00) - 900 MHz TDR length retest

- Recalibrated CH0 to 900 MHz and remeasured the 26.25 in, 86.25 in, and 158 in samples (conductor 1 open). The cable-entry reflection now separates from the far-end echo.
- Measured from each sample's cable-entry reflection, VF was 0.581, 0.581, and 0.577. A three-length fit gives VF 0.572 and a 0.45 ns connection delay, with every sample within about 0.5 in.
- The 250 MHz short-sample error came mostly from overlapping echoes. VF depends on the sweep band (about 0.58 here versus 0.555 at 250 MHz), and the 158 in echo is weak (0.014). See [the 900 MHz retest](onetrace-tdr/TDR_EXPERIMENT.md#2026-12-15-900-mhz-calibrated-retest).

## 2026-12-15 14:50 CST (UTC-06:00) - VF measurement procedure

- Documented the velocity-factor procedure (calibration, lead reference, sample captures, and calculations) in [VF_PROCEDURE.md](onetrace-tdr/VF_PROCEDURE.md).
- Added `onetrace-tdr/nanovna_vf.py` to capture standards, build the 900 MHz CH0 calibration, capture corrected sweeps, and compute VF and the length fit. It reproduced the 2026-12-15 results from the saved captures, and a live recapture of the 158 in sample matched within 0.013 ns.

## 2026-12-15 15:58 CST (UTC-06:00) - SMA/PCB interface photo

- Added a photo and notes on the two-SMA PCB adapter used for the HTSX samples to [TEST_SETUP.md](onetrace-tdr/TEST_SETUP.md#sma-pcb-interface-2026-12-15), linked from [VF_PROCEDURE.md](onetrace-tdr/VF_PROCEDURE.md).

## 2026-12-15 16:55 CST (UTC-06:00) - CH0 reflection block diagram

- Added a NanoVNA-H CH0 reflection block diagram (instrument, fixture, reflections and PC processing) to [TEST_SETUP.md](onetrace-tdr/TEST_SETUP.md#ch0-reflection-block-diagram), with the graphics-canvas scene JSON.

## 2026-12-16 - OneTrace Pod PLC sourcing check

- Recorded the [DigiKey PLC sourcing snapshot](onetrace-pod/PLC_PART_SOURCING.md), including ST7580 stock and its listed 99-week lead time, alternative ICs, and unverified distributor availability. The proof-of-concept dev-kit selection is unchanged.
