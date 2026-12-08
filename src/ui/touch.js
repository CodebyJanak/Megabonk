import './touch.css';

function mk(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
}

/** On-screen controls for touch devices: floating move stick, drag-to-look, jump / slide / pause buttons. */
export function installTouch(input, onPause) {
  if (!matchMedia('(pointer: coarse)').matches) return false;
  document.body.classList.add('touch-ui');

  const root = mk('div', '', document.body);
  root.id = 'touch';
  const left = mk('div', 'zone left', root);
  const right = mk('div', 'zone right', root);
  const base = mk('div', 'stick-base', root);
  const knob = mk('div', 'stick-knob', base);

  // move stick
  const R = 55;
  let sid = null, ox = 0, oy = 0;
  left.addEventListener('pointerdown', (e) => {
    if (sid !== null) return;
    sid = e.pointerId;
    left.setPointerCapture(sid);
    ox = e.clientX; oy = e.clientY;
    base.style.display = 'block';
    base.style.left = ox + 'px';
    base.style.top = oy + 'px';
  });
  left.addEventListener('pointermove', (e) => {
    if (e.pointerId !== sid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.touchAxis.x = dx / R;
    input.touchAxis.z = -dy / R;
  });
  const endStick = (e) => {
    if (e.pointerId !== sid) return;
    sid = null;
    base.style.display = 'none';
    knob.style.transform = '';
    input.touchAxis.x = 0;
    input.touchAxis.z = 0;
  };
  left.addEventListener('pointerup', endStick);
  left.addEventListener('pointercancel', endStick);

  // look drag
  let lid = null, lx = 0, ly = 0;
  right.addEventListener('pointerdown', (e) => {
    if (lid !== null) return;
    lid = e.pointerId;
    right.setPointerCapture(lid);
    lx = e.clientX; ly = e.clientY;
  });
  right.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lid) return;
    input.mouseDX += (e.clientX - lx) * 1.4;
    input.mouseDY += (e.clientY - ly) * 1.4;
    lx = e.clientX; ly = e.clientY;
  });
  const endLook = (e) => { if (e.pointerId === lid) lid = null; };
  right.addEventListener('pointerup', endLook);
  right.addEventListener('pointercancel', endLook);

  // buttons
  const hold = (el, code) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      if (!input.keys.has(code)) input.pressed.add(code);
      input.keys.add(code);
    });
    const up = () => input.keys.delete(code);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const jump = mk('div', 'tbtn jump', root); jump.textContent = 'JUMP';
  const slide = mk('div', 'tbtn slide', root); slide.textContent = 'SLIDE';
  const pause = mk('div', 'tbtn pause', root); pause.textContent = '\u23f8';
  hold(jump, 'Space');
  hold(slide, 'ShiftLeft');
  pause.addEventListener('pointerdown', (e) => { e.preventDefault(); onPause(); });
  return true;
}
