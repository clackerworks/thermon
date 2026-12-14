# OneTrace Concept 3: Pod — Next Steps (Set 1)

Source: Confluence page "OneTrace Concept 3: Pod", Next Steps section.
Captured: 2026-12-14 08:45 CST (UTC-06:00)

The first set covers the steps from architecture through a first proof of concept.
Steps 5–7 (update system requirements, update architecture drawing, design enclosure
for Gate 0) follow after the proof-of-concept results are available.

| # | Step                          | Confluence status |
|---|-------------------------------|-------------------|
| 1 | Create architecture drawing   | Done              |
| 2 | Search for applicable dev kits | Open             |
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

## 2. Search for applicable dev kits — open

Candidates on the page (DigiKey pricing and availability as of 2026-12-11):

| Setup | Parts for two nodes | Total (USD) | Availability |
|-------|---------------------|-------------|--------------|
| ST7580 low-voltage | 2 × X-NUCLEO-PLM01A1 ($16.20), 2 × NUCLEO-F401RE ($19.07) | $70.54 ($32.40 without hosts) | In stock |
| ST7580 AC-coupled | Above plus 2 × STEVAL-XPLM01CPL ($31.47) | $133.48 | In stock |
| ST EVALKITST7580-1 | Full evaluation kit | TBD | Not stocked; 99-week lead time |
| Microchip PL460 | PL460-EK (EV13L63A) + SAME70 Xplained Ultra (DM320113) | TBD | In stock |

To close this step:

- Select the setup to buy (current choice: ST7580 AC-coupled).
- Price the PL460 option so the page’s ST7580 vs PL460 comparison can be made.
- Identify an RTD front-end eval board (MAX31865 or ADS1220) and a Pt100/Pt1000 sensor, if
  the proof of concept will measure temperature rather than only the PLC link.

## 3. Purchase dev kits — open

- Purchase request drafted in Outlook (not sent): 2 × X-NUCLEO-PLM01A1, 2 × NUCLEO-F401RE,
  2 × STEVAL-XPLM01CPL, $133.48 before tax and shipping.
- Waiting on approval from Tim.

## 4. Proof of concept (mock-up) — open

Goal from the page log: bench-test the PLC link on target cable during heater switching.

Questions the test should answer:

1. Coupling point — downstream of the relay/SSR vs upstream on the supply bus.
2. Heater-off behaviour — does the link survive relay/SSR off and duty-cycling (SR-07)?
3. Noise isolation — is a front-end filter needed, as in Raychem’s system?
4. Link reliability — packet loss and latency on a representative heating-cable length.

Safety: the evaluation boards are low-voltage hardware. Connection to energized heat-trace
wiring needs an engineered coupling/isolation setup and review before testing.

Also open (receiver side): confirm whether the Thermon controllers accept a temperature
written over Modbus as a control input.
