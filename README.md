# PortalTab

A two-window desktop physics sandbox for [Script Wars 2026 · Task 03](https://geekhaven-scriptwars-2026.vercel.app/tasks/portal-tab). Vanilla JavaScript, Canvas 2D and BroadcastChannel. No install or build required.

![Solo field with a luminous ball and launch controls](solo.png)

## Try a transfer

1. Use HTTPS or run `python -m http.server 8000` here and open http://localhost:8000 in desktop Chromium. For GitHub Pages publish main from the root.
2. Click **Open second window** or open the same URL in another window of the same browser profile. Use exactly two visible windows on one display at 100% zoom. On Windows snap them with Win + Left and Win + Right.
3. Check for **Right portal** on the left and **Left portal** on the right. Red shows the usable span. If the HUD says Peer found, reduce the gap or overlap. Click **Launch** to aim at the shared edge.
   If both windows still show Peer found, align their bottom edges and click **Set as left** in the left window only. Both windows switch to a shared bottom origin (y = −innerHeight), compensating for different toolbar heights. Click **Auto align** to restore desktop coordinates.
4. Drag anywhere toward the target and release. The drag starts a new shot here. Each pixel of drag adds 4 px/s up to 1450 px/s. Try an angled shot, move a window lower and watch the opening adjust.
5. For the bonus mode, stack the windows vertically and launch through the bottom edge. Close either window to return to solo play. **Reset ball** recalls the ball here without clearing the handoff counter.

| Left window | Right window |
| --- | --- |
| ![Right edge open](left.png) | ![Left edge open](right.png) |

The screenshots were captured separately during playback.

## Q1 · What crosses the channel and how is height preserved?

In [app.js](app.js), send() adds the common fields to the payload from pass(). This example uses shortened UUIDs and a rightward shot.

```js
{
  type: "pass", from: "A", box: {x:0,y:87,w:670,h:563},
  version: 2, author: "A", owner: "B", hits: 1,
  horizontal: true, sign: 1, depth: 2, across: 372.5,
  vx: 520, vy: 0
}
```

bounds() estimates the side border as half the outer/inner width difference and the content top as screenY + outerHeight − innerHeight − border. Window decoration measurements are estimates and can vary with browser, zoom and OS.

For a horizontal crossing, pass() adds the sender's content top to local y. With A at 87 and y at 285.5, across is 372.5 desktop CSS pixels. In receive(), B subtracts its own top of 95, yielding 277.5. Both positions represent the same desktop height. Moving B down another 40 pixels reduces its local y by 40. For vertical transfers the same formula uses desktop x. The entry axis starts one radius plus the residual depth inside the destination edge. Both velocity components are copied unchanged.

## Q2 · What prevents duplicate balls?

frame() converts elapsed milliseconds into seconds, caps stalls at 60 ms and splits movement into steps of at most 8 ms. step() checks the radius, direction, connected edge and overlap. A miss reflects just the wall-normal velocity.

On a hit, pass() copies position and velocity, assigns the peer as owner and sets ball to null **before** posting. It increments the version and handoff count once. step() returns immediately and subsequent substeps skip an absent ball. receive() accepts only a newer (version, author) pair. Repeated packets are ignored, and the UUID breaks ties on concurrent resets. The TheniX lettering, AI-generated android and particles are decorative. Only the red edge transfers the ball.

## Discovery and recovery

A hello prompts a reply. Both windows send bounds every 250 ms and on resize. heartbeat() expires silent peers after 1450 ms, typically within 1.7 seconds including polling. disconnect() closes the portal and respawns a missing ball. dispose() announces departure, cancels the animation and heartbeat and closes the channel on beforeunload or pagehide. Browser suspension or heavy throttling can delay timers.

Tested with two Chromium windows, horizontal and vertical transfers, unequal viewport origins, angled velocity, simulated heartbeat loss and pointer launch.
