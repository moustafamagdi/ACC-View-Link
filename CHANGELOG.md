# Changelog

## 1.6.2 (live validation pending)

- Handle a pre-existing classic SectionTool clipping set when applying Navis → ACC. Preserve compatible floor bounds and reject conflicting levels before moving the camera.
- Retry SmartSection box mismatches with explicit planes. Verify clipping after application and report rollback failures separately.
- Browser fixtures cover classic box replacement, level conflicts, clear, partial application with rollback, and SmartSection fallback. All five automated suites and isolated installer checks on Manage 2024/2027 passed. Live project reproduction remains pending.
- Replace the browser favorite using Browser setup to load the updated script.

## 1.6.1 — 2026-12-09 (installer prepared; live validation pending)

- Fix ACC → Navis `Invalid Section Box` when a six-plane box coexists with parallel active floor bounds. Normalize and retain the tightest same-facing bound, preserving the visible intersection.
- Explain genuinely unsupported clipping with more than six independent planes instead of silently dropping bounds.
- Add floor/box regression tests; all five browser/workflow/UI suites and isolated installer checks for installed 2024/2027 APIs pass. See [diagnosis and validation](docs/Section-Fix-1.6.1.md).
- Replace the browser favorite after installing; existing favorites embed the old code.

## 1.6.0 — 2026-11-26

- Replace the browser action grid with Manual/Live, direction and View/Selection/Both segments and one primary action. Live requires an explicit Start; Stop appears only while starting/running.
- Collapse to a 204 px translucent strip, expand to 256 px on hover/focus, retain Pin and drag position, release pointer focus on leave, and keep controls on screen after resizing.
- Move refresh/reconnect/resume into Connection settings. Persist content and controller preferences without starting sync on reopen.
- Selection-only live sync renews ownership without reading/writing the camera or clipping. Content and section changes rotate the live request generation to reject stale responses.
- Browser regression suites and actual Edge DOM/CSS fixture tests pass. Live ACC end-to-end acceptance of this release remains pending. Replace the favorite after installing.


## 1.5.4 — 2026-11-26

- Use direct native Revit identity-property searches before the generic fallback. Prefer a matching instance UniqueId; IFC GUID remains a fallback when no UniqueId matches.
- Keep FindAll and duplicate-result rejection instead of selecting the first numeric ID match. No Pris dependency is embedded in ACC View Link.
- Read-only project benchmark: combined lookup 9247 ms before / 369 ms after; independent checks UID 435 ms, IFC 512 ms, combined 377 ms, cached under 1 ms. These are native lookup measurements, not full browser latency.
- Add a reusable read-only native search regression plugin. Full updated ACC browser acceptance remains pending.


## 1.5.3 — 2026-11-26

- Fix native UniqueId lookup to search the internal Revit instance property category. Previously UID-only lookup missed existing elements.
- Reproduced failure using the selected project element, then verified the same UID-only query resolves its exact path after the fix (3956 ms; no selection mutation).
- User confirms Navis to ACC selection works; ACC to Navis full browser acceptance remains pending on this release.


## 1.5.2 — 2026-11-26

- Remove Undo ACC view and Undo Navis view buttons from the browser panel at the user’s request. Internal failure recovery remains available.
- Update browser regression fixtures and release acceptance priorities. Replace the bookmark after updating.


## 1.5.1 — 2026-11-26

- Read Revit instance identities only; exclude referenced parameter and Symbol/type identities that caused false ambiguous matches.
- Keep camera and clipping sync active when selection cannot be matched. Show a selection warning, skip repeated matching of the same rejected selection, and retry when selection changes or the option is toggled.
- Model/session changes, lost ownership and network failures still stop or recover the connection normally.
- Regression tests cover both directions, continuation after a failed selection, recovery on the next selection, no retry loop and exclusion of type identities. A read-only native lookup of the actual selected project element passed with its two instance identities. Full patched browser integration remains pending.


## 1.5.0 — 2026-11-26

- Remove Remember/Forget model link and Link selected pair; session choice is independent of saved ACC views.
- Match selected elements automatically by shared IFC GUID or UniqueId. Resolve native geometry to its nearest identifiable element.
- Reject missing and duplicate identities without clearing destination selection; retain bounded, revision-aware lookup caching.
- Existing controller direction and Include selection option enable continuous selection alongside camera/section sync.
- Browser regression coverage includes both selection shapes, automatic matching without saved links, duplicates, multi-selection and rollback. Native regression suites pass on installed Manage 2024/2027; full live ACC acceptance remains pending.


## 1.4.1 — 2026-11-26

- Fix ACC selection reading: accept the live viewer's `selection` field and the legacy `selectionSet` shape consistently for pairing, transfer verification and rollback.
- Reject unavailable or malformed selection data instead of treating it as an empty selection and clearing Navisworks.
- Add regression coverage for both shapes, nonempty reverse transfer, failed-apply rollback and malformed input. Existing camera and live-sync regression suites pass.

Replace the browser favorite from the updated Browser setup page after installing. The old favorite embeds the old code. Live ACC acceptance of this patched release remains pending; the defect was reproduced live on 1.4.0.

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
