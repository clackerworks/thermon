# OneTrace Pod: PLC part sourcing

Distributor snapshot: 2026-12-16, DigiKey US, USD. Stock, prices, and lead
times are listing values, not quotes or delivery commitments. Stock counts
refer to the exact ordering code shown, not the whole part family.

## ICs

| Part | Manufacturer | DigiKey availability | Design relevance |
|---|---|---|---|
| [ST7580](https://www.digikey.com/en/products/result?keywords=ST7580) (497-14758-ND) | STMicroelectronics | Active; 446 in stock; $14.84 at 1; listed manufacturer lead time 99 weeks | Narrowband PLC modem used by the selected proof-of-concept boards |
| [MPL460AT-I/4LB](https://www.digikey.com/en/products/result?keywords=MPL460AT-I%2F4LB) (PL460) | Microchip | Active; 0 in stock; $6.91 each at 1,000 (tape and reel); check lead time | Narrowband PLC modem candidate from another manufacturer; not a drop-in replacement |
| [AFE031AIRGZT](https://www.digikey.com/en/products/result?keywords=AFE031AIRGZT) | Texas Instruments | Active; 18,147 in stock; $7.08 at 1 (cut tape) or $4.37 each at 250 (tape and reel) | Analog front end only; requires a separate MCU or DSP running the modem |
| [ST7590](https://www.digikey.com/en/products/result?keywords=ST7590) | STMicroelectronics | Obsolete; 1,314 in stock; about $9.87 at 1 | Narrowband PLC modem; remaining stock is not a production supply path |
| [QCA7000-AL3B-R](https://www.digikey.com/en/products/result?keywords=QCA7000-AL3B-R) | Qualcomm | Active; 0 in stock; check lead time | HomePlug Green PHY (10 Mbps), not a narrowband ST7580 substitute |
| [ST8500](https://www.digikey.com/en/products/detail/stmicroelectronics/ST8500/9608544) | STMicroelectronics | Exact match showed "Not Available"; no price confirmed | PLC modem SoC; newer architecture, not a drop-in replacement |
| ST7540 / ST7540TR | STMicroelectronics | Obsolete; 0 in stock | Legacy narrowband modem |
| NCN49597MNRG / NCN49599MNG | onsemi | Both obsolete; NCN49597MNRG had 0 in stock; NCN49599MNG quantity not recorded | Legacy narrowband modems |
| MAX2981C/DW | Analog Devices (Maxim) | Discontinued; 0 in stock | Legacy PLC transceiver |

## Evaluation boards and open sourcing checks

- The [proof-of-concept dev-kit selection](NEXT_STEPS.md#2-search-for-applicable-dev-kits--done)
  remains unchanged. The earlier PL460 kit availability is separate from the
  zero-stock MPL460AT-I/4LB IC listing.
- Yamar boards seen at DigiKey: SIG100-EVB ($126.34, 19 in stock), DCAN500-EVB
  ($126.34, 6), and DCB1M-EVB ($126.75, 4). These are DC power-line options to
  evaluate separately; board stock does not confirm availability of the bare ICs
  or suitability for AC heat-trace wiring.
- Microchip ATPL360-EK was obsolete. Bare PL360/ATPL360 availability was not
  verified; the kit status does not establish IC status.
- Lumissil IS32CG5317EVK_KIT showed $1,375 and 1 in stock. Bare IS32CG5317
  availability was not verified. This is another HomePlug Green PHY option.
- Other PL460, QCA7000, NCN49599, and AFE031 ordering codes and the TI AFE032
  were not verified. Mouser blocked the lookup, so this snapshot does not
  confirm stock at another distributor.

**Sourcing decision:** Keep the ST7580 for the proof of concept. Before
depending on it in production, confirm lifecycle and replenishment with the
supplier. Compare the PL460 as a full narrowband modem alternative; consider the
AFE031 only if the project can take on the separate modem firmware and hardware.
