export function joystickAxes(dx, dy, radius = 48, deadzone = 0.12) {
  const length = Math.hypot(dx, dy),
    amount = Math.min(1, length / radius);
  if (amount <= deadzone) return { x: 0, z: 0 };
  const power = (amount - deadzone) / (1 - deadzone);
  return { x: (dx / (length || 1)) * power, z: (dy / (length || 1)) * power };
}
export function bindTouch({
  stick,
  knob,
  canvas,
  buttons,
  allowed,
  onLook,
  onAction,
}) {
  const state = { x: 0, z: 0 },
    held = new Map();
  let stickPointer = null,
    lookPointer = null,
    lastX = 0,
    lastY = 0;
  const clearStick = () => {
    state.x = state.z = 0;
    stickPointer = null;
    knob.style.transform = "translate(-50%, -50%)";
  };
  const update = (e) => {
    const r = stick.getBoundingClientRect(),
      radius = r.width * 0.38,
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2,
      length = Math.hypot(dx, dy);
    Object.assign(state, joystickAxes(dx, dy, radius));
    const scale = Math.min(1, radius / (length || 1));
    knob.style.transform = `translate(calc(-50% + ${dx * scale}px),calc(-50% + ${dy * scale}px))`;
  };
  stick.addEventListener("pointerdown", (e) => {
    if (!allowed() || stickPointer !== null) return;
    e.preventDefault();
    stickPointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    update(e);
  });
  stick.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickPointer) update(e);
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    stick.addEventListener(event, (e) => {
      if (e.pointerId === stickPointer) clearStick();
    });
  canvas.addEventListener("pointerdown", (e) => {
    if (!allowed() || lookPointer !== null) return;
    lookPointer = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== lookPointer || !allowed()) return;
    onLook(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(event, (e) => {
      if (e.pointerId === lookPointer) lookPointer = null;
    });
  for (const button of buttons) {
    button.addEventListener("pointerdown", (e) => {
      if (!allowed()) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      const key = button.dataset.key;
      if (["f", "camera", "attack", "interact"].includes(key)) onAction(key);
      else held.set(e.pointerId, key);
    });
    const release = (e) => held.delete(e.pointerId);
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      button.addEventListener(event, release);
  }
  return {
    state,
    has: (key) => [...held.values()].includes(key),
    reset() {
      clearStick();
      lookPointer = null;
      held.clear();
    },
  };
}
