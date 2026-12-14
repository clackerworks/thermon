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
- Details and next steps are in `NANOVNA_TEST_SETUP.md`.
