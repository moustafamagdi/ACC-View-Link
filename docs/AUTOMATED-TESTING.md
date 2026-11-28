# Automated testing

The repository includes repeatable tests for important acceptance cases. Test layers are reported separately: **mocked browser/service contracts**, **real Edge DOM/CSS with a simulated viewer**, and **actual Navisworks API + local HTTP on Autodesk's bundled sample**. None of these is a real ACC project end-to-end test.

## Run

Requirements: Windows, Node.js/npm; Microsoft Edge for UI tests; installed Manage 2024/2027 and .NET Framework for optional native tests.

```powershell
npm ci
.\Test-Automated.ps1 -IncludeEdge
# Optional: opens a separate Navisworks instance with an Autodesk sample, then closes it.
.\Test-Automated.ps1 -IncludeEdge -NativeYears 2027
# Test both installed years when available:
.\Test-Automated.ps1 -IncludeEdge -NativeYears 2024,2027
```

The runner writes per-suite logs plus `results.json` and `results.md` under a timestamped `tests-runtime/automated-*` directory. Any failed suite makes the command fail after writing the report. `Acceptance-results.json` contains individual mapped cases. Native tests do not attach to or edit the user's project session. Native runners keep their sample process alive briefly for local HTTP checks; allow a few minutes.

For browser contracts only, `npm test` does not require Navisworks or a live ACC session. `npm run test:ui` runs the Edge fixture. No APS credentials or pairing token is supplied to these browser fixtures.

## Coverage and results — 28 November 2026

| Checklist | Automated coverage | Latest result | Remaining live acceptance |
| --- | --- | --- | --- |
| T02-N/A | Exact manual selection, repeated/new fixture elements, no camera requests | PASS | Real identity matching and end-to-end latency |
| T07-N/A | Live selection updates, heartbeat/ownership, no camera requests | PASS | Real ACC selection and native instance matching |
| T09 | Ten visible-controller switches and expected selected elements | PASS | Both-mode camera/clipping/selection under real asynchronous load |
| T10 | Stop clears ownership and scheduled updates | PASS | User-visible behavior in ACC |
| E02-N/A | 64 elements accepted, 65 rejected without changing destination | PASS | Real model identities and performance at the limit |
| E03-N/A | Empty source clears destination selection only | PASS | Actual ACC/native selection state |
| C02-N/A | Browser six-plane rotation transfer in both directions, five unit/viewer fixtures | PASS | Actual Docs SmartSection and real project coordinates |
| C02 | 32 rotated boxes, large coordinates, native round-trip, box mode on Manage 2027 | PASS | Real ACC-to-native integration |
| C03/C04/C05/C06 | Native planes/clear, clipping-preservation options, stale ownership, both projections | PASS on 2027 | ACC viewer integration, floor conflicts and visual framing |
| U01/U03, part of T01/T10 | Edge hover, opacity/size, Pin, focus release, Start/Stop, settings, viewport bounds | PASS | User's ACC page and other browser/environment combinations |
| Selection/reconnect guards | Existing WorkflowTests and LiveSyncTests regression suites | PASS | Full live-case coverage is not implied |

**Execution:** all five browser/UI suites passed; 10 individually mapped acceptance cases passed. The separate `Test-Native.ps1 -Year 2027` run completed successfully on Navisworks API 24 and the bundled sample. Manage 2024 was not rerun in this round. Source behavior and the v1.6.0 release installer were not changed by this test-only update.

[Machine-readable mapped results](Automated-Acceptance-2026-11-28.json) · [English live checklist](LIVE-TEST-CHECKLIST-1.6.0.en.md) · [القائمة العربية](LIVE-TEST-CHECKLIST-1.6.0.md)

Do not mark a live checklist row PASS merely because its mapped automated test passed. Tests with simulated property maps cannot measure actual lookup speed or prove Autodesk viewer compatibility.
