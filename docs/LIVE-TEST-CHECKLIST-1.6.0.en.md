# Live acceptance checklist — ACC View Link 1.6.0

Updated **28 November 2026**. [العربية](LIVE-TEST-CHECKLIST-1.6.0.md) · [Automated tests and results](AUTOMATED-TESTING.md) · [Download](https://github.com/moustafamagdi/ACC-View-Link/releases/tag/v1.6.0)

This is the English version of the 47-case checklist. IDs match the Arabic version. Historical 1.4.x / 1.5.x matrices are evidence, not instructions for the current UI.

## Evidence and status rules

- The user previously confirmed selection in **both directions**, but reported slow ACC → Navis selection. That is historical live evidence, not full acceptance of 1.6.0.
- A native lookup benchmark improved from 9,247 ms to 369 ms for one project element. This is **not** end-to-end browser latency.
- Browser contract tests, real Edge UI fixtures and isolated installer tests have passed. On 28 November, the native 2027 sample tests also passed, including 32 rotated boxes. See the automated report for scope.
- **Targeted real-ACC results are available:** [live integration report, 28 November](Live-Integration-2026-11-28.md). Three-element selection round trips, numeric straight/rotated box transfer and manual clearing passed in Manage 2027 + Edge + Model Coordination. Full acceptance remains pending.
- Results: **NOT TESTED / PASS / FAIL / PARTIAL / BLOCKED**. T02, T03 and C01–C03 are PARTIAL for the live scope documented in the report; all other rows are NOT TESTED for current live acceptance unless stated otherwise. 2025/2026 cases are BLOCKED until those environments are available.

## Preparation and recording

Save work. Use a test environment for model replacement, disconnects, installation and rollback. Install 1.6.0, restart Navisworks, replace the bookmark, and refresh ACC. Use corresponding models with compatible coordinates and shared identities. Prepare three identifiable elements and record the original camera, clipping and selection. Start with Manage 2027 + Edge and record **Docs** or **Model Coordination** separately.

For every test requiring both directions, record two runs: `-N` = Navis → ACC and `-A` = ACC → Navis. Repeat IDs for each environment; a pass on Docs is not a pass on Model Coordination.

```text
Test ID: T02-A
Tool / bookmark: 1.6.0 / 1.6.0
Environment: Manage year | browser + version | Docs or Model Coordination
Mode / direction / content:
Result: PASS / FAIL / PARTIAL / BLOCKED
Expected:
Actual:
Latency: first element __ s | new element __ s | repeated element __ s
Evidence: redacted screenshot, short video or reproducible notes
```

Do not share paired bookmark URLs, pairing secrets or confidential project URLs.

## Round 1 — P0: core workflow

Allow approximately 30–45 minutes. Stop the affected scenario if a wrong element is selected or unrelated state changes.

| ID | Test and procedure | Pass criteria |
| --- | --- | --- |
| T01 | Open from the ribbon, create the new bookmark, select the correct session; invoke the bookmark twice. | Correct session, one panel, no automatic Live start. |
| T02 | Manual → Selection; transfer three different elements, then the first again; both directions. Measure each transfer. | Exact counterpart by identity; camera/clipping unchanged; record first/new/repeated latency. Historical live success needs current verification. |
| T03 | Manual → View, section disabled; keep a different destination selection and clipping; change camera and zoom; both directions. | View transfers; destination selection and clipping stay unchanged. |
| T04 | Manual → Both; transfer a different view and two known elements; both directions. | View and exact selection transfer; no added hide/isolate/color changes. |
| T05 | Live → Navis → ACC → View; Start, then pan/orbit/zoom ten times. | ACC follows; changes in the destination do not reverse-control the source; UI remains responsive. |
| T06 | Repeat T05 with ACC controlling Navis. | Navis follows the camera/zoom; ownership stays with ACC. |
| T07 | Set different camera/clipping in each application; Live → Selection; alternate three elements; both directions. | Only selection follows; no camera/clipping changes; Live stays active. |
| T08 | During Live switch View → Both → Selection → Both while moving/selecting; both directions. | Only enabled content transfers; no stale camera update after entering Selection; no manual restart required. |
| T09 | Live → Both; change controller ten times while moving and selecting. | New controller wins; no late selection or camera jump from the previous controller. |
| T10 | In separate Live runs press Stop, select Manual, and close ×; move the source after each. | Updates stop; reopening does not start Live; no duplicate panels/timers. |

Latency is a measurement, not a guaranteed threshold. First Navis → ACC selection may build a property map. Report stalls and distinguish first-use, new-element and cached transfers.

## Round 2 — P0: clipping and projection

| ID | Test and procedure | Pass criteria |
| --- | --- | --- |
| C01 | Manual → View + Include Section Box; transfer a box with recognizable boundary elements; both directions. | Correct location and clipping boundaries, not merely a similar-looking box. |
| C02 | Rotate the source box, then transfer; both directions. | Orientation, location and boundaries preserved; no replacement with a different axis-aligned box. |
| C03 | Begin with destination clipping; disable source clipping and transfer with Include Section Box; Manual and Live, both directions. | Destination clipping is removed. |
| C04 | Keep different destination clipping; disable Include Section Box; transfer/sync View, both directions. | Camera changes; destination clipping stays unchanged. |
| C05 | During Live View/Both toggle section off, change source clipping, then toggle on; both directions. | Live continues; destination clipping preserved while off and follows again when on; no stale clipping update. |
| C06 | Switch Perspective/Orthographic and zoom in Manual and Live; both directions. | Correct projection and zoom; no unexplained flip/jump. Different viewport proportions may change horizontal framing. |
| C07 | Repeat C01–C06 in single-model Docs; also test an active floor selection, then clear it. | Normal transfer works without floor conflicts; conflicting floor state is rejected clearly without corrupting the previous view. |

## Round 3 — P1: selection edge cases

| ID | Test and procedure | Pass criteria |
| --- | --- | --- |
| E01 | Transfer two, then ten known matching elements using Selection; both directions. | Exact group only; no view changes. |
| E02 | Transfer 64 known matching elements, then 65; both directions. | 64 accepted if all identities match; 65 rejected without changing destination selection. |
| E03 | Clear source selection, transfer; repeat in Live, both directions. | Destination selection clears; camera/clipping stay unchanged. Historical success needs current verification. |
| E04 | Keep a destination selection; transfer a source element with no counterpart/shared identity. | Clear warning; previous destination selection preserved. |
| E05 | Transfer a Selection group containing one valid and one unmatched element. | Entire selection change rejected; no partial application. |
| E06 | Live → Both; choose an unmatched element, move camera/clipping, then choose a valid one; both directions. | Warning does not stop other enabled updates; next valid selection recovers; no continuous repeated lookup of the unchanged failure. |
| E07 | Use a test destination with duplicate model/element identities. | Reject ambiguity rather than selecting the first hit; preserve destination selection. Requires suitable duplicate test data. |
| E08 | Select geometry within an identifiable family; repeat with different families/types. | Correct owning instance; no accidental Type, Level or referenced-object match. |
| E09 | Transfer Both with a valid view and unmatched selection. | Report view transferred / selection failed; preserve previous selection; do not claim complete success. View transfer is not rolled back. |

## Round 4 — P1: sessions, connection and panel

| ID | Test and procedure | Pass criteria |
| --- | --- | --- |
| R01 | Open two different Navis sessions; select the intended one in Manual. | Transfer to the selected session only; no Remember or saved-view binding needed. |
| R02 | Stop/restart the tool connection in a test session; choose ⚙ → Reconnect. | Correct model reconnects, or manual choice is requested for ambiguity; no false connected state. |
| R03 | Disable Resume after reconnect; start Live, disconnect and restore. | Connection may return but Live does not restart automatically. |
| R04 | Enable Resume; repeat with the same model and revision. | Same controller/content resume only for an unambiguous matching session/revision. |
| R05 | Change the ACC model/version or open another Navis model while Live in a test environment. | Old updates stop/reject; no automatic writes to the replacement model; reopening/selecting the new session restores use. |
| R06 | Hide the ACC tab, then return; test Resume on and off. | Background updates pause and the resume preference is respected. |
| R07 | Disconnect while Live, then close the panel or select Manual before reconnecting. | No delayed automatic resume after cancellation; reopening starts without Live. |
| U01 | Hover/leave, Pin/leave, then unpin/leave after clicking controls. | Small translucent collapsed strip; hover expands; Pin retains expansion; old button focus does not leave it stuck open. |
| U02 | Change position, Pin, content, section and Resume; reopen panel and browser. | Preferences restore without automatically starting Live. |
| U03 | Drag near screen edges, shrink the window and change browser zoom. | Controls stay accessible; no inaccessible off-screen area; long content scrolls. |
| U04 | Open Browser setup; switch EN/AR and create a bookmark by dragging/copying. | Correct text/direction and working bookmark without Console or extension. |

## Round 5 — P2: compatibility, installation and endurance

| ID | Test and procedure | Pass criteria |
| --- | --- | --- |
| I01 | Install the GitHub asset on a different test account/computer; create its own favorite; run T01–T07. | No dependency on development-machine files or another user's paired bookmark. |
| I02 | In a test environment install an older version, update to 1.6.0, then Restore previous installation; restart and replace bookmark each time. | Intended version works, previous files restore, other add-ins remain intact. |
| I03 | Manage 2024: run T01–T10, C01–C06, E01–E06, R02–R06 with ACC. | Complete acceptance on that environment; native compilation alone is insufficient. |
| I04 | Manage 2025: install and run the I03 set. | Same acceptance; record the actual Navis build. BLOCKED until environment available. |
| I05 | Manage 2026: install and run the I03 set. | Same acceptance; record the actual Navis build. BLOCKED until environment available. |
| I06 | Repeat the acceptance set on the other viewer: Docs / Model Coordination; include multiple models in Coordination. | Correct selection and clipping independently verified in each viewer. |
| I07 | Chrome: run T01–T10, C01–C06, R02–R06. | Bookmark, local connection, transfers and recovery work; record browser version. |
| Q01 | Large model, 30 minutes: baseline with Live off, then View and Both with clipping/selection in both directions. | Record CPU/RAM/latency and responsiveness; no freeze or unexplained continuous growth. Numeric resource limits are not established. |
| Q02 | Twenty open/start/stop/close cycles. | One panel, no updates after close, no obvious duplicated activity. |
| Q03 | Temporarily block Navis with a dialog/operation in a test model, then release it. | Clear timeout/warning, no freezing command backlog, recovery without stale commands. |

## Separate engineering checks

Malformed packets, late responses and failed selection application have automated coverage. Invalid origin/key/binding, old client behavior and timeout/retry limits need broader engineering review; this is not a completed security audit. Installer fault injection and ZIP path protection are tested in isolated directories—do not intentionally damage a working installation.

## Not current features

Undo, Remember, Forget and Link selected pair were removed. Remote transport, hide/isolate, colors and Clash/Issue synchronization are outside current scope. Pris is independent and is not required for ACC View Link acceptance.

**First results to send:** T01, T02-N/A, T07-N/A, T09, C02-N/A and C03-N/A. Include elapsed times and visible messages. Mark failures explicitly; do not generalize a pass to an untested direction or environment.
