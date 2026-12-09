# Section Box hotfix 1.6.1 — 9 December 2026

## Confirmed cause

The affected live Model Coordination viewer exposed eight planes: six from the section tool and two active floor-selector bounds. Both floor bounds lay outside the section box. Version 1.6.0 counted all eight and rejected the transfer with `Invalid Section Box.` No scene changes were made during diagnosis.

## Change

Normalize the ACC clipping planes, then reduce same-facing parallel bounds to their most restrictive bound (largest normalized offset for the viewer's `n·x+w <= 0` half-space). This preserves the intersection: an outside floor bound is redundant, while an inside floor bound correctly trims the box. Opposite-facing normals remain distinct. The viewer's source vectors are never mutated.

Inactive floor sentinels remain excluded. If more than six independent bounds remain, stop before transferring and explain that the floor selection or additional section planes must be cleared. Do not silently discard real clipping bounds. The existing protection against receiving a Navis box while a conflicting ACC floor is active remains unchanged.

## Validation

- Browser regression tests passed for Coordination/meters and Docs/feet, millimeters, centimeters and inches.
- Added cases for outside floor bounds, tighter scaled floor bounds, independent seventh-plane rejection, inactive sentinels and unchanged source vectors.
- Workflow, LiveSync, mapped acceptance and headless Edge panel suites passed. These use mocked viewer/bridge interfaces.
- Installer build and isolated install/rollback/security self-tests passed against installed Manage 2024 and 2027 APIs.
- Live root cause was inspected; **live transfer with the patched bookmark is NOT TESTED**. No live-pass claim is made.

## Apply

Install `ACC-View-Link-Setup-1.6.1.exe`, restart Navisworks, and open ACC View Link's browser setup page. Replace the old favorite with the newly generated favorite. Close the old ACC View Link panel and reopen it using the new favorite. An old favorite embeds the old JavaScript and will continue showing the error even after installation.

The installer was prepared locally; no changes were made to the running user's installed plugin or bookmark in this work session. No project URLs, model names, coordinates or pairing data are included in this report.
