# OneTrace Concept 3: Pod — Next Steps (Set 1)

Source: [OneTrace Concept 3: Pod — Next Steps](https://thermon.atlassian.net/wiki/spaces/~712020cf7fa701ce6241c890bc9d7d25775b77/pages/4991811592/OneTrace+Concept+3+Pod#Next-Steps).
Updated: 2026-12-16

The first set covers the steps from architecture through a first proof of concept.
Steps 5–7 (update system requirements, update architecture drawing, design enclosure
for Gate 0) follow after the proof-of-concept results are available.

| # | Step                          | Confluence status |
|---|-------------------------------|-------------------|
| 1 | Create architecture drawing   | Done              |
| 2 | Search for applicable dev kits | Done             |
| 3 | Purchase dev kits             | Open              |
| 4 | Proof of concept (mock-up)    | Open              |

## 1. Create architecture drawing — done

A draft draw.io architecture and a basic wiring diagram are on the page:

- Power-line section: line interface (fuse, MOV/TVS), isolated AC/DC flyback (SR-08),
  PLC coupling (coupling capacitor, transformer, band-pass filter) across an isolation barrier.
- Power rails: 12 V line driver, 3.3 V logic with hold-up.
- PLC modem: ST7580 or PL460, narrowband below 500 kHz, UART to MCU.
- Low-power 32-bit MCU: RTD sampling and filtering, calibration in NVM, packet framing and
  pod ID, report interval (SR-07), alarms, watchdog and brown-out.
- RTD front end (MAX31865 or ADS1220) over SPI, with input protection and EMI filter, to a
  3- or 4-wire Pt100/Pt1000 RTD on the pipe (SR-01).
- Optional radio: BLE or sub-GHz.

## 2. Search for applicable dev kits — done

The ST7580 AC-coupled setup was selected for the first proof of concept.
Candidates on the page (Digi-Key pricing and availability as of 2026-12-11):

| Setup | Parts for two nodes | Total (USD) | Availability |
|-------|---------------------|-------------|--------------|
| ST7580 low-voltage | 2 × X-NUCLEO-PLM01A1 ($16.20), 2 × NUCLEO-F401RE ($19.07) | $70.54 ($32.40 without hosts) | In stock |
| ST7580 AC-coupled | Above plus 2 × STEVAL-XPLM01CPL ($31.47) | $133.48 | In stock |
| ST EVALKITST7580-1 | Full evaluation kit | TBD | Not stocked; 99-week lead time |
| Microchip PL460 | PL460-EK (EV13L63A) + SAME70 Xplained Ultra (DM320113) | TBD | In stock |

The PL460 cost comparison remains open. If the proof of concept expands from
testing the PLC link to measuring temperature, select an RTD front-end evaluation
board (MAX31865 or ADS1220) and a Pt100/Pt1000 sensor.

See [PLC part sourcing](PLC_PART_SOURCING.md) for the separate IC availability
check, including the ST7580 lead time and alternatives from other manufacturers.

## 3. Purchase dev kits — open

- The PO request was sent to Robin on 2026-12-14. Tim O’Connor approved the
  Digi-Key ST7580 evaluation set on 2026-12-16: 2 × X-NUCLEO-PLM01A1,
  2 × NUCLEO-F401RE, and 2 × STEVAL-XPLM01CPL, for $133.48 before tax and shipping.
- Awaiting the PO number from Robin; no order confirmation yet. Once the number
  is issued, add it to the [purchase form](purchase-requests/P.O.DigiKey_PLM01_OneTrace_Pod_devkits.xlsx),
  place the Digi-Key order, and record the confirmation and expected delivery date.

## 4. Proof of concept (mock-up) — open

Once the kits arrive, bring up the two-node AC-coupled PLC link on a low-voltage
bench setup before testing on representative heat-trace cable during heater switching.

Questions the test should answer:

1. Coupling point — downstream of the relay/SSR vs upstream on the supply bus.
2. Heater-off behaviour — does the link survive relay/SSR off and duty-cycling (SR-07)?
3. Noise isolation — is a front-end filter needed, as in Raychem’s system?
4. Link reliability — packet loss and latency on a representative heating-cable length.

Safety: the evaluation boards are low-voltage hardware. Connection to energized heat-trace
wiring needs an engineered coupling/isolation setup and review before testing.

Also open (receiver side): confirm whether the Thermon controllers accept a temperature
written over Modbus as a control input.
