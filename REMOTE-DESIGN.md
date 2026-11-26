# Remote connection feasibility

Status: design study, 26 November 2026. No remote listener, relay, firewall rule,
cloud resource or credential-sharing feature has been enabled by this release.

## Conclusion

Both LAN/VPN and Internet operation are technically feasible without APS model
access. The bridge transfers view/selection state; each reviewer still opens a
model they are already authorized to access. The current implementation is
strictly localhost: its listener, host validation and loopback check intentionally
reject remote clients. Changing a URL to an IP address is not sufficient.

| Option | LAN / corporate VPN | Internet |
| --- | --- | --- |
| Direct ACC browser to Navisworks HTTPS endpoint | Possible with trusted TLS, an authorized firewall rule and browser policy support; adds inbound access to the host | Not recommended: inbound exposure, NAT, certificates and host access become operational burdens |
| Authenticated relay with outbound device connections | Recommended: relay can run on a company-managed server | Recommended: hosted relay over TLS, with authenticated device pairing |
| Browser directly connects to relay | Fewer components, but must validate ACC Content Security Policy and permitted origins | Same constraint; not assumed to work in Autodesk's hosted viewer |
| Local companion on ACC-side computer connects to relay | Reuses the existing permitted bookmarklet → localhost path; requires a small local installation | Same client architecture; avoids an inbound port on either workstation |

## Preferred architecture

~~~mermaid
flowchart LR
  N[Navisworks add-in on device A] <-->|Outbound WSS / TLS| R[Authenticated session relay]
  R <-->|Outbound WSS / TLS| C[Local companion on device B]
  C <-->|Paired localhost connection| A[ACC bookmarklet on device B]
~~~

The relay can be deployed inside the LAN/VPN or on a managed Internet service.
The ACC-side companion is a new component, not a browser extension. It uses the
same browser-origin allowlist and a separate local pairing key. A direct browser
relay client is an optional alternative only after testing ACC's actual CSP.

## Session behavior and controls

- A host creates a session; a short-lived join code initiates pairing, followed
  by host acceptance or organizational identity verification.
- Join codes are not long-lived bearer secrets. Use unique device identities,
  revocable short-lived session credentials and TLS certificate validation.
- Never reuse or send the current DPAPI-protected localhost pairing key to the
  relay or another device. Pair each browser only with its own local companion.
- One named controller at a time. Controller changes create a new generation
  and invalidate old messages on both sides, not just at the relay.
- Each message carries session ID, generation, sequence, source model/revision
  identity and payload schema version. Reject expired, duplicate and out-of-order
  messages. Reconnect discards queued commands and sends only fresh current state.
- Coalesce camera and clipping updates; do not queue every mouse movement.
  Use backpressure, bounded payloads and adaptive update intervals. RTT, server
  placement and model redraw time determine responsiveness; no latency claim is
  justified before measurement.
- Stop releases control immediately where reachable; a heartbeat lease expires
  automatically otherwise. Resume remains explicit or user-opted-in and requires
  matching model revisions. A different model or device must not inherit control.
- Current native fingerprints include local file paths/metadata and are opaque device-local identifiers, not universal project IDs. A remote session must explicitly associate the host model/revision with the ACC model; never infer cross-device identity from matching basenames.
- Selection still needs verified source-model/element identity mapping. Network
  transport cannot solve mismatched coordinates, revisions or element identities.
- Transmit only required state and identity references, not model geometry.
  Do not log selection payloads, project URLs or tokens by default. Define retention,
  data location and access audit requirements with the organization's IT team.
- TLS protects transport; the relay can otherwise read payloads. If the relay is
  outside the trusted boundary, evaluate end-to-end payload encryption and device
  key verification before deployment; do not describe TLS alone as end-to-end.

## What must be built and tested

1. Define and version the remote message/session protocol separately from the
   current local HTTP API.
2. Add an outbound client to the Navisworks plugin and build the ACC-side companion.
3. Implement the authenticated relay, join/leave UI, controller ownership, expiry,
   revocation and model/revision agreement.
4. Test two actual PCs on the LAN, then VPN, then an Internet-hosted relay. Include
   simultaneous controllers, network loss, device sleep, stale queued updates,
   model changes, revoked access and slow large-model redraws.
5. Validate Edge/Chrome permissions and ACC CSP on the target enterprise policy.
6. Measure bandwidth and latency with camera-only and camera-plus-section workloads.

A useful first pilot is two devices on the same corporate network, a small model,
one controller and manual transfer. Expand to continuous sync after lease and
reconnect behavior passes fault-injection tests. The current 1.4.0 localhost
feature work is reusable, but it is not a remotely deployable implementation.

## Primary references

- [Microsoft Edge Local Network Access guidance](https://learn.microsoft.com/en-us/deployedge/ms-edge-local-network-access): localhost/private network requests can require permission and are affected by enterprise policies.
- [Chrome 147 release notes](https://developer.chrome.com/release-notes/147): local-network restrictions extend to WebSockets; switching transports does not remove browser access policy requirements.
- [Autodesk Viewer Model API](https://aps.autodesk.com/en/docs/viewer/v7/reference/Viewing/Model/): external identity mapping and model metadata.
- [Autodesk Viewer selection API](https://aps.autodesk.com/en/docs/viewer/v7/reference/Viewing/Viewer3D/): aggregate selection is model-scoped.
- [Autodesk on format-specific element identities](https://www.autodesk.com/support/technical/article/caas/sfdcarticles/sfdcarticles/Do-common-element-identifying-properties-for-various-CAD-formats-exist-in-Navisworks.html): there is no universal element identifier across CAD formats.
- [Autodesk on RVT/NWD external IDs](https://www.autodesk.com/support/technical/article/caas/sfdcarticles/sfdcarticles/Why-do-the-externalID-property-values-differ-for-the-same-object-in-the-same-model-between-Revit-and-Navisworks.html): identically named external-ID properties can represent different concepts.
