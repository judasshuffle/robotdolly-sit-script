---
description: Darkride visitor app and furniture script boundaries
applyTo: '**/*.js'
---

Darkride reserves avatar animation wrappers for visitor-owned scripts. A local
entity created by a world script still runs in world context: do not use that
as an avatar controller. Keep native animation calls in the explicitly installed
visitor app. Handle native user clicks there and validate tagged furniture;
do not accept world messages as instructions to move the visitor's avatar.

Browser HUD mocks cannot verify these native access restrictions. Verify the
installed viewer's log and run the visitor-side seating/pose/standing smoke check.
Native interfaces used by CommonJS modules must be passed in explicitly.

`MyAvatar.pinJoint` calls native `resetLookAtRotation`. Calling it each frame
locks the orbit camera. `beginSit` establishes the hip pin once; maintain the
seat with avatar transform setters so the visitor keeps camera look control.

The WebAssembly JS loader rewrites literal `Script.resolvePath`/`Script.require`
calls even inside qualified expressions. Pass resolved URLs and page modules
from the root script into helpers; `E.Script.resolvePath(...)` is incorrectly
rewritten to a missing member on `E` by that loader.

`Script.load` creates a transient, non-user-loaded script in this viewer. An
installer must use `ScriptDiscoveryService.loadOneScript` for a visitor app that
should resume after restart, or have it loaded directly through Running Scripts.
Supervised seat diagnostics should suppress their HUD so engine teardown cannot
leave abandoned tablet buttons. Verify collisions are enabled after standing.
