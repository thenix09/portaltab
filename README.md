# PixelReplay

[Script Wars 2026 · Task 02](https://geekhaven-scriptwars-2026.vercel.app/tasks/pixel-replay)

Draw on a 16 × 16 DOM grid and replay your edits in order. The editor uses vanilla HTML, CSS and JavaScript with no dependencies or build step.

![PixelReplay with an emerald robot cat, palette, tools and live preview](studio.png)

## Try it

Open index.html or run `python -m http.server 8000` in this folder and visit http://localhost:8000. For GitHub Pages, publish the root of the main branch.

1. Choose **Load sample** to try the robot cat. Its dark background counts as painted pixels. Undo once to restore your previous image. Press **Replay** on the sample sprite. Switch to 4× mid-playback and press Stop to restore the finished image.
2. Choose **Clear board** for a fresh time-lapse. Pick a swatch or custom color. Click, drag, or focus the canvas and use arrow keys and Space.
3. Use **Bucket** for a four-direction flood fill, **Picker** to sample a color or **Eraser** to paint white. Hide the grid for a clean view.
4. Undo with Ctrl+Z and redo with Ctrl+Y or Ctrl+Shift+Z. Command works too. Reload to resume with both stacks intact.
5. **Export PNG** downloads a 512 × 512 image with a white background and no grid. Only the exporter uses an offscreen canvas. Each DOM pixel becomes a crisp 32 × 32 block.

![A time-lapse in progress with editing controls locked](replay.png)

## Q1 · What exactly does a five-cell drag save?

[paint and finish](app.js#L77-L92) record **one array per stroke**. Dragging the default mint pencil across the first five white cells produces this single entry in undoStack.

```js
[
  {i: 0, before: '#ffffff', after: '#61f5ae'},
  {i: 1, before: '#ffffff', after: '#61f5ae'},
  {i: 2, before: '#ffffff', after: '#61f5ae'},
  {i: 3, before: '#ffffff', after: '#61f5ae'},
  {i: 4, before: '#ffffff', after: '#61f5ae'}
]
```

The index is row × 16 + column, starting at zero. The grid handles pointer events centrally. Pointer capture keeps the drag connected outside the grid and trace interpolates between sampled positions. Release, cancellation, lost capture or window blur ends the stroke.

A Map keyed by index preserves first-visit order. The guard `if(stroke.has(i) || board[i]===c)return;` skips revisits and unchanged pixels. Backtracking cannot replace the original color. finish pushes the Map values together and clears redoStack only for a real change. [transfer](app.js#L93) moves an entire action between stacks and applies before for undo or after for redo.

## Q2 · Where does replay read from? What if speed changes or I clear?

[activeActions and replay](app.js#L201) read the current undoStack after the latest Clear marker. There is no separate permanent log. Clear marks the first changed cell with `clear: true` so the previous drawing stays undoable without appearing in the next time-lapse. Undoing Clear brings back its replay. Redo entries stay out until restored.

- `queue = activeActions().flat()` preserves stroke order and first visits within each stroke. The display starts white. Each tick draws the next change on the grid and miniature without mutating board or the stacks.
- setSpeed cancels the pending timeout and schedules the next tick at 65 / speed milliseconds. The position stays unchanged at 1×, 2× and 4×.
- render disables Clear and the editing controls. The Clear handler also checks playing. Pointer edits and keyboard shortcuts are blocked during playback. Stop cancels the timer and renders the saved board.
- save writes board, undoStack and redoStack to localStorage under pixelReplay.v1 after completed edits and history changes. Reloading mid-replay restores the committed artwork. Storage is local to this browser and origin.

## Quick regression test

Clear, drag five cells, backtrack and release outside. Undo once to remove all five. Refresh, redo and then undo again. Paint a different cell and verify that Redo is unavailable. Fill the background, start replay, switch speeds and check that Clear stays disabled until playback finishes.
