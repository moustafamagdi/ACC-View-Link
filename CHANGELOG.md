# Changelog

## 1.4.0 — 2026-11-26

- Persist browser panel position, Pin and section/selection/resume preferences.
- Remember model links scoped to native revision, Manage release and ACC identity.
- Add bounded reconnect, tab pause/resume and opt-in restoration of live control.
- Add manual and optional live selection transfer using explicit pairs or exact shared identities within a linked source model.
- Reject stale, missing and ambiguous element matches without replacing destination selection.
- Add native and browser regression tests and reproducible native test runners.
- Document LAN/VPN and Internet remote-transport feasibility; transport remains localhost-only.

Validation: native tests passed on Manage 2024 and 2027; browser harness and installer self-tests passed. The new selection workflow still requires live ACC verification on project data. Manage 2025/2026 remain untested on installed products.

## 1.3.0

Initial repository baseline: per-version installer for Manage 2024–2027, camera/projection/clipping transfer, live controller switching, floating browser panel and pinning.
