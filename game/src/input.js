// EMBERFALL DECK — mouse + keyboard input. Clicks are matched against the
// regions the renderer registered this frame (topmost last-drawn wins).

import { W, H } from './render_common.js';

export function attachInput(canvas, ui, dispatch) {
  function toGameCoords(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * W,
      y: ((ev.clientY - rect.top) / rect.height) * H,
    };
  }
  canvas.addEventListener('mousemove', (ev) => {
    ui.hover = toGameCoords(ev);
  });
  canvas.addEventListener('mouseleave', () => { ui.hover = null; });
  canvas.addEventListener('click', (ev) => {
    const p = toGameCoords(ev);
    // Last registered region is on top (overlays register after the scene).
    for (let i = ui.regions.length - 1; i >= 0; i--) {
      const r = ui.regions[i];
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        dispatch(r.action, r.data);
        return;
      }
    }
    dispatch('clickEmpty', p);
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key;
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(key)) ev.preventDefault();
    dispatch('key', key);
  });
}
