# Live integration results — 28 November 2026

ACC View Link **1.6.0**, Navisworks **Manage 2027**, Edge **158.0.4370.45**, actual **ACC Model Coordination** with two loaded models. This is targeted live evidence, not complete acceptance. Docs and other Manage/browser versions were not tested in this run.

## Method

The installed bookmark panel's actual manual transfer handlers were invoked in the open Edge session. Timings use `performance.now()` around the awaited handler, including bridge requests and matching. They do **not** measure the time until the final rendered frame appears. Destination selections and section planes were read back independently. No mocked viewer or native API was used.

Project identifiers, element identities, coordinates, pairing data and screenshots are deliberately excluded. Original states were retained locally and restored after testing. No model files were saved.

## Selection

| Scenario | ACC → Navis (ms) | Navis → ACC (ms) | Verification |
| --- | ---: | ---: | --- |
| Initial element, first transfer | 719 | 2836 | One native item; exact original ACC model/dbId recovered |
| Same element, warm repeat | 246 | 686 | Exact ACC counterpart recovered |
| Second element | 612 | 677 | Exact ACC counterpart recovered |
| Third element | 722 | 704 | Exact ACC counterpart recovered |
| First element again | 152 | 697 | Exact ACC counterpart recovered |

All four paired follow-up runs preserved the ACC viewport state exactly. The first Navis → ACC transfer includes first-use mapping work; do not compare it directly with warm transfers. This is a small sample from one model, not a performance guarantee. Native selection was read back as one item on the initial run; every paired run returned to the same originating ACC model and element ID. Native camera/section preservation was not independently captured for each selection run.

## View and Section Box

| Scenario | ACC → Navis (ms) | Navis → ACC (ms) | Result |
| --- | ---: | ---: | --- |
| View, section excluded | 115 | 135 | Commands completed successfully; full T03 preservation criteria still pending |
| Axis-aligned six-plane box | 168 | 142 | Both destination plane sets matched |
| Rotated six-plane box, 0.37 rad | 104 | 138 | Both destination plane sets matched within geometric tolerance |
| Clear source clipping, destination initially clipped | 93 | 111 | Zero active destination planes, both directions |

Rotated-box comparison used normal error below `1e-7` and signed plane-distance error at the box center below `1e-5 m`. Maximum observed normal error was `2.105e-8`; maximum distance error was `3.791e-6 m` (approximately **0.0038 mm**) in both destinations.

An initial diagnostic compared raw plane offsets at large world coordinates and incorrectly flagged the rotated box. Rechecking signed distance at the box center accounts for the effect of small normal rounding errors on those offsets. The corrected geometric check passed. Product code was not changed.

## Checklist status

| ID | Current live status | Remaining scope |
| --- | --- | --- |
| T02-N / T02-A | PARTIAL: three elements and repeat passed identity round-trip checks | Independently verify native camera/clipping unchanged per transfer; broaden element/model coverage |
| T03-N / T03-A | PARTIAL: manual view commands completed | Deliberately different destination selection/clipping preservation |
| C01-N / C01-A | PARTIAL: manual six-plane numeric transfer passed | Visual inspection of recognizable boundary elements |
| C02-N / C02-A | PARTIAL: manual rotated-plane numeric transfer passed | Visual inspection of clipped boundary elements |
| C03-N / C03-A | PARTIAL: manual clear passed from clipped destinations | Live clear |
| All other current live cases | NOT TESTED in this run | Retain existing automated/historical evidence separately |

Next priorities: live selection-only (T07), live clipping and hot toggle (C03/C05), controller/content switching (T08/T09), then single-model Docs (C07). Manual numeric passes must not be promoted to Live or Docs passes.

## Restoration

- ACC: original eye and target restored exactly; up-vector difference `2.78e-17`; projection type unchanged; selection empty; no active clip planes. Two inactive floor-selector sentinel planes remain as originally present.
- Navis: restored from the original private baseline JSON after verifying the same session binding. Eye/target error below `1.17e-10 m`; up-vector error below `1.92e-14`; projection unchanged; selection empty; section empty; live sync inactive.
- Temporary fetch instrumentation removed and DevTools closed. Camera framing can depend on viewport aspect ratio; verification was performed with DevTools open, as at baseline capture.

## Edge automation interruption

The automation controller intermittently stopped because it could not verify the current Edge URL. Edge was available as a native Windows window, but not as a directly connected browser in the available browser inventory. Changing the default browser did not eliminate the interruption. These observations do not establish the controller's internal root cause.

In the subsequent authorized session, reacquiring the current Edge window and using fresh accessibility observations allowed this run to complete. Test batches used `finally` restoration, and restoration was independently checked. This is a recovery workflow, **not a permanent fix**. The earlier stop was obeyed; no security check was disabled or bypassed. No browser extension, remote debugging port or browser replacement was introduced. A permanent controller fix remains outside this repository; the issue is not evidence that ACC View Link itself stopped syncing.
