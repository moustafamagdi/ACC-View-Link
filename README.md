# ACC View Link

A local bridge between **Autodesk Navisworks Manage 2024–2027** and the **ACC Docs / Model Coordination** viewer. Current version: **1.3.0**.

Transfer the camera, zoom, Perspective/Orthographic projection and section box/planes in either direction. Optional continuous sync lets one application control the other. No APS account integration or browser extension is required.

## Features

- Manual Navis → ACC and ACC → Navis transfer.
- Live controller selection and switching; Stop sync is shown only when a controller is selected.
- Include Section Box can be changed during live sync.
- Rotated section boxes, independent planes, clearing clipping and destination Undo.
- Draggable translucent browser panel with Pin to keep it open.
- Session selector identifies the model, Manage release and process.
- English browser setup page with an Arabic language option.
- Per-user installer, version-specific compilation and installation rollback.

## Install and use

1. Build or obtain the installer, then run Install / Update.
2. Save your work and restart Navisworks.
3. Open **My Navis Tools → ACC View Link → Browser setup**.
4. Drag the bookmark button to your browser favorites bar.
5. Open the matching model in ACC and click the favorite. Select the matching Navisworks session.
6. Transfer manually or choose a live controller.

Replace the favorite after updating the tool. Each Windows account creates its own favorite. The bridge connects applications on the **same computer**.

## Build

Windows, .NET Framework and at least one supported Navisworks Manage installation are required. Node.js is needed only for browser tests.

~~~powershell
.\Build.ps1
~~~

This builds the installer into **dist/**, then builds version-specific bundles in a temporary folder reported by the script. To build only the distributable installer, run **Build-Installer.ps1**.

The installer detects installed Manage releases 2024–2027 using their registry locations, with the default installation paths as a fallback. It compiles separate DLLs against each installed release's local Autodesk API. No Autodesk API DLLs are redistributed. Compilation must succeed for every detected release before installed manifests are replaced. Rerun setup after installing an additional supported Manage release.

## Validation

| Release | Current evidence |
| --- | --- |
| Manage 2024 | Compiled against API 21; native runtime tests passed |
| Manage 2025 | Build path implemented; not compiled or runtime-tested locally |
| Manage 2026 | Build path implemented; not compiled or runtime-tested locally |
| Manage 2027 | Compiled against API 24; native runtime tests passed |

On 2024 and 2027: perspective/orthographic transfer, 32 rotated section boxes, independent planes, clipping off, live section options in both directions, stale-request rejection, destination clipping preservation and Undo baseline passed on Autodesk's bundled sample model. Legacy clipping calculations were compared against the 2027 native API. A full ACC browser integration run was not repeated for 1.3.0. Edge was used for prior live ACC validation; other browsers still need testing.

Run browser regression tests:

~~~powershell
node .\source\BrowserTests.cjs
node .\source\LiveSyncTests.cjs
~~~

Run installer tests in isolated temporary directories:

~~~powershell
$report = Join-Path $PWD 'Installer-validation.txt'
Start-Process .\dist\ACC-View-Link-Setup-1.3.0.exe -ArgumentList @('--self-test', ('"' + $report + '"')) -Wait
Get-Content $report
~~~

## Architecture and limitations

- **AccViewLink.cs:** Navisworks plugin, connection form and authenticated loopback HTTP bridge.
- **Browser.js / Setup.html:** bookmarklet client, floating controls and bilingual setup page.
- **SectionTransfer.cs:** 2027 native clipping API.
- **SectionTransferLegacy.cs:** 2024–2026 View clipping JSON API.
- **SyncLease.cs / CameraComparison.cs:** exclusive controller ownership, stale-request protection and suppression of unchanged views.
- **Installer.cs / MultiBuild.cs:** per-user deployment, local version-specific compilation and manifest rollback.
- **FloatingRibbon.cs / FloatingTools.xaml:** ribbon integration. Other My Navis Tools commands still require their own compatible plugins; this package does not port those tools.

Models must share compatible coordinates. Different viewport aspect ratios can produce different horizontal framing. Selection, visibility, isolation, colors, Clash identity and ACC Issues are not synchronized. Browser changes and corporate policies can affect bookmarklet/localhost connectivity. Live sync stops when the ACC tab is hidden, the model changes or the connection fails. Polling is approximately 300 ms after the previous request completes; this is not frame-by-frame streaming.

## Local data

The pairing secret is stored per user with Windows DPAPI. The generated Browser Setup.html contains a paired bookmark and must never be committed or shared. This repository excludes pairing data, generated browser setup pages, models, screenshots and local test reports. Do not add project-specific URLs or credentials to source or issue reports.

## Development

This repository is the maintained source location going forward. See [ROADMAP.md](ROADMAP.md) for planned work. Features listed there are not implemented promises.
