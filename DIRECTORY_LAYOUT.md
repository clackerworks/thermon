# Directory layout (implemented)

Implemented: 2026-12-14

```
thermon/
├── ACTIVITY.md
├── DIRECTORY_LAYOUT.md
├── company-process/
│   ├── purchase-order-process.txt
│   └── purchase-requests/
│       ├── P.O.blank.xlsx
│       ├── P.O.DigiKey_template.xlsx
│       └── example_updated_P.O.10PO097045_DK_Hellfire_IO_Rev1.3_VarHF35101_10_30_2025_1.xlsx
├── onetrace-pod/
│   ├── NEXT_STEPS.md
│   └── purchase-requests/
│       └── P.O.DigiKey_PLM01_OneTrace_Pod_devkits.xlsx
└── onetrace-tdr/
    ├── TEST_SETUP.md
    ├── TDR_EXPERIMENT.md
    └── nanovna_tdr.py
```

## Decisions

- Keep one root activity log to preserve the chronology across the Pod and
  reflectometry work.
- Keep the filled-out dev-kit PO with the Pod project; reusable PO forms and
  the example PO belong under company-wide processes.
- Drop the `NANOVNA_` prefixes from documents placed in `onetrace-tdr/`.
- Replace spaces in the example PO filename with underscores and retain its
  existing `_1` copy suffix.
- Update references and the documented script command to match the new paths.
