# 1.6.0 UI verification

Updated live acceptance checklist: [28 November 2026](LIVE-TEST-CHECKLIST-1.6.0.md). The results below are automated/fixture evidence, not completed live ACC acceptance.

Run `node source/BrowserTests.cjs`, `node source/WorkflowTests.cjs`, `node source/LiveSyncTests.cjs`.
For actual DOM/CSS verification install Playwright in a development dependency directory, set NODE_PATH accordingly, and run `node source/PanelUITests.cjs`. This test launches an isolated headless Edge with a synthetic ACC origin and mocked local service; it does not control the user's ACC session or model. Requires installed Edge.

Verified: hover/focus expansion, 204px translucent collapsed strip, 256px expanded panel, Pin retention/unpin collapse, settings menu, explicit Live Start/Stop, selection-only section visibility, viewport clamping, no JavaScript errors. Mock workflow tests separately verify selection-only transfer does not send camera requests, both-mode resumption and switching to Manual stops live ownership.

Live ACC acceptance is still pending. Install 1.6.0, restart Navisworks, replace the bookmark from the local setup page, refresh ACC and invoke the new bookmark. Test Manual and Live in both directions, Selection only, Both, section on/off, Pin and unpin, reconnect.
