# ACC View Link

A local bridge between **Autodesk Navisworks Manage 2024–2027** and the **ACC Docs / Model Coordination** viewer. Current version: **1.4.0**.

Transfer the camera, zoom, Perspective/Orthographic projection and section box/planes in either direction. Optional continuous sync lets one application control the other. No APS account integration or browser extension is required.

## Features

- Manual Navis → ACC and ACC → Navis transfer.
- Live controller selection and switching; Stop sync is shown only when a controller is selected.
- Include Section Box can be changed during live sync.
- Rotated section boxes, independent planes, clearing clipping and destination Undo.
- Draggable translucent browser panel with Pin to keep it open.
- Session selector identifies the model, Manage release and process; matching model/revision links can be remembered.
- Persistent panel settings, bounded reconnect and optional automatic resume.
- Explicit element pairs and exact shared-identity selection transfer, including optional live selection.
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

On 2024 and 2027: perspective/orthographic transfer, 32 rotated section boxes, independent planes, clipping off, live section options in both directions, stale-request rejection, destination clipping preservation and Undo baseline passed on Autodesk's bundled sample model. Legacy clipping calculations were compared against the 2027 native API. A full ACC browser integration run was not repeated for 1.4.0. Edge was used for prior live ACC validation; other browsers still need testing.

Run browser regression tests:

~~~powershell
node .\source\BrowserTests.cjs
node .\source\LiveSyncTests.cjs
node .\source\WorkflowTests.cjs
~~~

Run installer tests in isolated temporary directories:

~~~powershell
$report = Join-Path $PWD 'Installer-validation.txt'
Start-Process .\dist\ACC-View-Link-Setup-1.4.0.exe -ArgumentList @('--self-test', ('"' + $report + '"')) -Wait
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

Models must share compatible coordinates. Different viewport aspect ratios can produce different horizontal framing. Selection can be transferred using saved element/source links. Visibility, isolation, colors, Clash identity and ACC Issues are not synchronized. Browser changes and corporate policies can affect bookmarklet/localhost connectivity. Live sync pauses when the ACC tab is hidden. Transient connection failures trigger bounded retries; opt-in resume requires the same unambiguous model revision. Model changes require explicit re-linking. Polling is approximately 300 ms after the previous request completes; this is not frame-by-frame streaming.

## Local data

The pairing secret is stored per user with Windows DPAPI. The generated Browser Setup.html contains a paired bookmark and must never be committed or shared. This repository excludes pairing data, generated browser setup pages, models, screenshots and local test reports. Do not add project-specific URLs or credentials to source or issue reports.

## Development

This repository is the maintained source location going forward. See [ROADMAP.md](ROADMAP.md) for planned work. Features listed there are not implemented promises.

## 1.4.0 workflow features

- Position, Pin, Include Section Box, Include selection and the resume preference persist per browser profile. Reopening the bookmark does not automatically start live control. The last controller is remembered for reconnect, not automatically executed.
- Click **Remember model link** after choosing and verifying a matching session. The link includes the native document/revision, Manage release and ACC model identity. An outdated or ambiguous saved link is never replaced with an unrelated sole session. **Forget model link** also removes its element mappings.
- Transient disconnections retry up to eight times, with delays capped at 30 seconds. **Reconnect** retries manually. **Resume sync after reconnect** is off by default; enable it to resume the previous controller after the same revision reconnects. Stop/Close cancels retries. Reconnecting starts a new native live Undo baseline.
- For selection, select exactly one corresponding element in each application, then click **Link selected pair**. The explicit pair works even when external IDs differ. If exact shared IDs and a searchable native identity property exist, the source association also enables other matching elements automatically. Formats without common identities require explicit pairs; names and bare element numbers are not guessed.
- Use **Selection Navis → ACC**, **Selection ACC → Navis**, or **Include selection in live sync**. Up to 64 elements per transfer; an empty source clears selection. Missing or ambiguous identities leave destination selection unchanged and report an error. Selection transfer does not zoom, change visibility or participate in the camera Undo buttons.
- Saved links are revision-scoped, local to this browser profile and limited to 30 ACC model pages / 500 explicit element pairs per page. Clearing browser storage removes these preferences and mappings.

Native selection identity/clear/stale-revision checks passed on Manage 2024 and 2027. Reconnect, persistence and mapping behavior passed the browser test harness. Full live ACC validation of the new selection workflow remains pending; 2025/2026 remain untested on real installations.

See [REMOTE-DESIGN.md](REMOTE-DESIGN.md) for the LAN/VPN and Internet feasibility study. Remote connectivity is not enabled in this release.

Native regression runner (opens only the bundled Autodesk sample in a new process):

~~~powershell
.\Test-Native.ps1 -Year 2024
.\Test-Native.ps1 -Year 2027
~~~
