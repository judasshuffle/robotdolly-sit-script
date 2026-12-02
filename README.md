# Robot Dolly Sit Script

Two-person sofa seating for Darkride / Robot Dolly, with an individual pose HUD
for each sitter. Four bundled sitting poses, saved height/position/yaw adjustments,
and a Stand up button. Desktop panel and VR tablet use the same controls.

The domain owns two independent seat reservations. One visitor cannot take an
occupied place. Standing releases it; disconnects and lost clients expire after
16 seconds. The existing sofa model and its scripts stay intact: small child
entities provide the click targets and reservation server.

## Tracking

Native `beginSit` / `endSit` and seated animation role overrides preserve the
normal head/hand tracking graph. This never uses the full animation override
which bypasses tracking. Real headset hand alignment still needs a VR test.
Jump or Ctrl+Shift+S also releases a shared seat, even if the HUD fails to open.
Your normal camera controls stay available while seated, including looking around
and orbiting your avatar. The body stays anchored independently of the camera.

## Install on Judas's sofa

Stand within 12 metres of the sofa and load [tools/install-sofa.js](./tools/install-sofa.js)
using the raw GitHub URL of a specific commit in **Running Scripts > From URL**.
The installer finds the supplied sofa model, adds a hidden reservation controller
and two small `SIT 1` / `SIT 2` labels, then stops. Running it again detects the
existing controller and avoids making duplicate seats. It also installs the
visitor app, [sofa-app.js](./sofa-app.js), from the same GitHub commit. Click either label to sit.
Initial seat positions use the sofa's dimensions; each sitter can fine-adjust them.

Each visitor must install [sofa-app.js](./sofa-app.js) once using its raw GitHub
commit URL in **Running Scripts > From URL**. Keep it running. Darkride reserves
avatar animation access for the visitor's own scripts, so world entity scripts
cannot provide this pose HUD by themselves. The app responds to your native
click on a tagged seat label; it does not accept world messages commanding your avatar.

## Files

- [sofa-app.js](./sofa-app.js): visitor-owned app handling native seat clicks.
- [seat-point.js](./seat-point.js): inert furniture marker, with no avatar control.
- [seat-server.js](./seat-server.js): authoritative two-place reservation service.
- [seat-client.js](./seat-client.js): visitor-side reservation client and lifetime management.
- [seat-rider.js](./seat-rider.js): retired entity entry, cleans up old local riders.
- [seat-session.js](./seat-session.js): native seating, pose changes and restoration.
- [sofa-hud.js](./sofa-hud.js): desktop/VR HUD adapter.
- [sit-hud.html](./sit-hud.html): HUD source.
- [hud-page.js](./hud-page.js): generated page module for GitHub raw hosting.
- [sit-hud.js](./sit-hud.js): optional standalone personal seating tool.

Deployed script URLs should use a commit hash. All imports resolve beside the
entry script. No runtime files require local disk, S3 or a separate web server.
The HTML is packaged as a module because GitHub raw serves HTML as plain text.

## Development

```sh
node build-hud.cjs
node test-seat-session.cjs
node test-seat-server.cjs
node test-seat-rider.cjs
node test-sofa-app.cjs
```

Animations are supplied by the installed viewer; none are redistributed here.
This repository contains scripts and UI only, with no private world snapshots,
account credentials or sofa model files.
