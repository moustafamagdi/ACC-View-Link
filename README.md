# ACC View Link

**Move between Navisworks and ACC without losing your place.**

Transfer a view, a selection, or both between **Autodesk Navisworks Manage** and the **Autodesk Construction Cloud 3D viewer**. Use a single transfer button, or let either application control the other with live sync.

[**Download v1.6.0 for Windows**](https://github.com/moustafamagdi/ACC-View-Link/releases/download/v1.6.0/ACC-View-Link-Setup-1.6.0.exe) · [Release notes](https://github.com/moustafamagdi/ACC-View-Link/releases/tag/v1.6.0) · [العربية — البداية السريعة](docs/QUICKSTART.ar.md) · [Report a problem](https://github.com/moustafamagdi/ACC-View-Link/issues)

No browser extension, APS credentials, or separate Pris installation is required. Navisworks and the browser run on the **same Windows computer**.

## A small panel over your model

| Manual transfer | Live sync |
| :---: | :---: |
| ![Manual panel with direction, content and Section Box options](docs/images/manual-panel.png) | ![Live selection sync with a controller and Stop button](docs/images/live-panel.png) |

When you move the mouse away, the panel becomes a compact translucent strip. Hover to expand it; **Pin** keeps it open. Drag the header to reposition it. Position and Pin are remembered.

![Collapsed translucent panel](docs/images/collapsed-panel.png)

*Screenshots show the actual v1.6.0 interface running in a demo fixture with a fictional model name, not a client project.*

## Where it helps

- **Coordination meetings:** investigate in Navisworks, then bring the ACC view to the same location so everyone can follow.
- **Issue review:** open the same area and section in both applications instead of navigating twice.
- **Element checks:** select a corresponding element across the two models when they share a supported identity.
- **Model review:** switch the controlling application as you move between desktop coordination and the browser viewer.

## What transfers

| Choice | What it includes |
| --- | --- |
| **View** | Camera position, viewing direction, zoom and Perspective / Orthographic projection |
| **Selection** | Selected elements only; camera and clipping stay independent |
| **Both** | View and selected elements |
| **Include Section Box** | Adds section boxes, rotated boxes, planes and clipping off when View is included |

Both **Navis → ACC** and **ACC → Navis** are available. Live sync has one controller at a time; you can switch direction and change content or section options while it runs. **Stop sync** ends live updates.

## Install and connect — about five steps

1. **Download the installer** from [Releases](https://github.com/moustafamagdi/ACC-View-Link/releases/latest). Save your work and close Navisworks. Run `ACC-View-Link-Setup-1.6.0.exe` and choose **Install / Update**.
2. **Open Navisworks**, load your model, then open **My Navis Tools → ACC View Link**. The installer targets Manage 2024–2027 and installs for your Windows account.
3. **Open Browser setup** from the Navisworks tool. Show your browser Favorites bar with **Ctrl + Shift + B**, then drag the setup page's bookmark button onto it. The setup page is available in English and Arabic.
4. **Open the corresponding model in ACC**, wait for the 3D viewer to load, and click your new **ACC View Link** favorite. Choose the matching Navisworks session from the panel. There is no saved view-link or manual element-pair setup.
5. **Choose your workflow:** select **Manual**, direction and content, then **Transfer**; or select **Live**, controller and content, then **Start sync**.

**Updating?** Restart Navisworks, replace the old favorite using the updated Browser setup page, refresh ACC, and click the new favorite. The bookmark contains the browser code, so installing alone does not update it.

Each Windows user creates their own favorite. Do not share the generated setup page or bookmark URL: they include a local pairing secret.

## Requirements and compatibility

- Windows with a licensed Navisworks **Manage** installation and access to the corresponding ACC model.
- Supported target releases: **2024, 2025, 2026, 2027**. The installer compiles against each detected local Autodesk API; no Autodesk API DLLs are redistributed.
- ACC **Docs** single-model viewer or **Model Coordination** 3D viewer.
- **Edge** is the tested browser. Other browsers have not completed acceptance testing.
- Models must have compatible coordinates and units. Selection additionally needs matching **UniqueId / IFC GUID** values.

| Environment | Validation evidence |
| --- | --- |
| Manage 2024 and 2027 | Native camera/clipping tests passed in earlier releases; v1.6.0 builds and isolated installer tests passed |
| Manage 2025 and 2026 | Version-specific build/install paths implemented; not validated on local installations |
| v1.6.0 browser panel | Actual Edge DOM/CSS fixture tests passed, including hover, Pin and narrow viewports |
| Transfer, selection, reconnect and live ownership | Automated browser regression suites passed |
| v1.6.0 end-to-end with a real ACC project | Acceptance testing still pending; earlier live use confirmed selection in both directions |

Start with the [updated English live test checklist — 28 Nov 2026](docs/LIVE-TEST-CHECKLIST-1.6.0.en.md) ([العربية](docs/LIVE-TEST-CHECKLIST-1.6.0.md)), including steps, pass criteria and result templates. See also the [automated evidence summary](docs/Test-Matrix-1.6.0.csv) and [UI validation details](docs/UI-Validation-1.6.0.md). Targeted compatibility is not a claim that every environment has been tested.

## Selection behavior and performance

Selection uses shared element identities, not display names or bare numeric IDs. Missing or ambiguous counterparts are rejected without clearing the destination. An **empty source selection intentionally clears** the destination. Up to **64 elements** can be transferred at once.

A selection lookup failure during live sync shows a warning; other enabled view/section updates can continue. Choose another element, or change the content option away from Selection/Both and back to retry.

The native search was optimized in 1.5.4. One project-element benchmark improved from **9,247 ms to 369 ms**; repeat lookups are cached. This measures native lookup only, not full browser transfer time or a guarantee for other models. The ACC identity map may take longer to build on first use. [Benchmark evidence](docs/Selection-Performance-1.5.4.json)

Latest [live integration results — 28 November 2026](docs/Live-Integration-2026-11-28.md): three-element selection round trips and manual straight/rotated Section Box transfer and clearing were verified in Manage 2027 + Edge + Model Coordination. Warm selection transfers measured 152–722 ms across the tested directions; first Navis → ACC mapping took 2,836 ms. These are small-sample handler timings, not rendered-frame benchmarks or full Live/Docs acceptance.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Panel does not open | Wait for a supported ACC 3D viewer to finish loading. After an update, replace the favorite. |
| No Navisworks session | Open ACC View Link from the Navisworks ribbon. Use **⚙ → Refresh sessions** and select the intended session. |
| Disconnected | Check that Navisworks and the model are still open. Use **⚙ → Reconnect**. Optional **Resume after reconnect** only resumes the same unambiguous model revision. |
| Live sync pauses | Keep the ACC tab visible. Hidden tabs pause live updates. |
| View is offset | Check model revisions, coordinates and units. This release does not calibrate differently positioned models. |
| Selection cannot be matched | Check that both models expose the same instance identity. Duplicate model instances can make a match ambiguous. |
| Local connection or bookmark is blocked | Corporate browser policies may restrict bookmarklets or localhost connections. Ask your IT team about the policy; an extension is not required. |
| Other ribbon buttons are disabled | This package includes the My Navis Tools ribbon; its other commands require their separate plugins. |

The current installer is **not digitally signed**. Obtain it from this repository's release and compare its SHA-256 with the published checksum if you need to verify the download. Follow your organization's software policy.

## Scope and local data

- Camera, projection, selection and optional clipping are supported. **Hide/isolate, colors, Clash results and ACC Issues are not synchronized.**
- LAN/VPN/Internet remote sync is not enabled. [Remote feasibility study](REMOTE-DESIGN.md)
- Different viewport proportions can produce different horizontal framing. Live polling is approximately 300 ms after the preceding update completes, not frame-by-frame streaming.
- The bridge uses authenticated loopback HTTP on ports **18762–18766**. The pairing secret is protected per Windows user using DPAPI. Browser preferences are stored in local storage.
- Generated pairing data, user setup pages, client models and runtime diagnostics are excluded from version control. Share only redacted diagnostics in issues.
- The installer offers **Restore previous installation** when a backup exists. Restart Navisworks and recreate the matching favorite after restoring. There is no dedicated uninstaller yet.

## Build and contribute

Windows, .NET Framework and at least one target Manage installation are required to build. Node.js is used for browser tests.

```powershell
.\Build.ps1
node .\source\BrowserTests.cjs
node .\source\LiveSyncTests.cjs
node .\source\WorkflowTests.cjs
```

`Build.ps1` creates the installer under `dist/` and validates version-specific compilation. `Build-Installer.ps1` builds only the distributable installer. Native sample tests are available through `Test-Native.ps1 -Year 2024` or `-Year 2027`; they launch a separate Navisworks process with an Autodesk sample model. See [UI validation](docs/UI-Validation-1.6.0.md) for the Playwright/Edge fixture.

Run the mapped test suite with `npm ci` then `.\Test-Automated.ps1 -IncludeEdge`. Add `-NativeYears 2027` for actual Navisworks sample/API tests. See [automated testing and results](docs/AUTOMATED-TESTING.md) for coverage and limits.

For an issue, include your tool version, Manage year, browser, Docs/Coordination viewer, direction, content choice and a short reproduction. Remove project URLs, tokens and confidential model information first.

[Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Issues](https://github.com/moustafamagdi/ACC-View-Link/issues)

ACC View Link is an independent tool; it is not an Autodesk product or an official Autodesk integration.
