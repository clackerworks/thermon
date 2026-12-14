# Proposed Directory Layout — For Review

Date: 2026-12-14

## Current state (flat)

```
thermon/
├── NANOVNA_TDR_EXPERIMENT.md
├── NANOVNA_TEST_SETUP.md
├── nanovna_tdr.py
├── ONETRACE_ACTIVITY.md
├── ONETRACE_POD_NEXT_STEPS.md
├── thermon-purchase-order-process.txt
└── purchase-requests/
    ├── P.O.blank.xlsx
    ├── P.O.DigiKey_template.xlsx
    ├── P.O.DigiKey_PLM01_OneTrace_Pod_devkits.xlsx
    └── example_updated_ P.O.10PO097045_....xlsx
```

## Proposed layout

```
thermon/
├── ACTIVITY.md                        # shared log (covers both concepts)
├── company-process/
│   ├── purchase-order-process.txt     # the process doc
│   └── purchase-requests/             # blank + template POs
│       ├── P.O.blank.xlsx
│       ├── P.O.DigiKey_template.xlsx
│       └── example_updated_ P.O.10PO097045_....xlsx
├── onetrace-pod/                      # Concept 3
│   ├── NEXT_STEPS.md                  # was ONETRACE_POD_NEXT_STEPS.md
│   └── purchase-requests/             # project-specific PO
│       └── P.O.DigiKey_PLM01_OneTrace_Pod_devkits.xlsx
└── onetrace-tdr/                      # Concepts 7/8 (TDR + FDR)
    ├── TEST_SETUP.md                  # was NANOVNA_TEST_SETUP.md
    ├── TDR_EXPERIMENT.md              # was NANOVNA_TDR_EXPERIMENT.md
    └── nanovna_tdr.py
```

## Rationale

- **onetrace-pod/** — Concept 3 (Pod). Everything about the Pod dev-kit
  purchase (including the filled-out PO) lives with the project.
- **onetrace-tdr/** — Concepts 7/8 (TDR/FDR). NanoVNA front-end
  characterization work. Name covers both TDR and FDR as one measurement
  family (could be `onetrace-tdr-fdr/` if preferred).
- **company-process/** — company-wide procedures and reusable reference
  files: the PO process doc + blank/template/example PO spreadsheets.
  Future procedures (packing slips, expense policies, etc.) drop in here.
- **ACTIVITY.md stays at root** — the log interleaves both concepts
  chronologically; splitting it would break the timeline.
- Execution note: use `git mv` to preserve file history.

## Open questions

1. **Activity log split?** Keep single root-level log (timeline intact),
   or split into per-concept logs (one file per topic)?
2. **Filled-out Pod PO location?** Keep under `onetrace-pod/` (project
   evidence) or move to `company-process/purchase-requests/completed/`
   (procurement records view)?
3. **NANOVNA_ filename prefix?** Drop it inside `onetrace-tdr/` (folder
   already gives context) or keep descriptive filenames?
4. **Filename normalization?** `example_updated_ P.O.10PO097045_...xlsx`
   contains spaces — rename to underscores for scriptability?
