export const LOBBY_POSES = Object.freeze([
  { id: "idle", name: "At ease" },
  { id: "hero", name: "Explorer" },
  { id: "wave", name: "Wave" },
  { id: "salute", name: "Salute" },
  { id: "think", name: "Thinking" },
  { id: "emote", name: "Celebrate" },
]);

// Dedicated preview surface: pointer capture handles touch, mouse and pen alike.
// Two-finger pinch never changes the world camera; cancellation leaves no held input.
export function bindLobbyOrbit(element, lobby, allowed, reducedMotion = false) {
  const pointers = new Map();
  let pinch = 0;
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const reset = () => {
    const ids = [...pointers.keys()];
    pointers.clear();
    pinch = 0;
    lobby.spin = 0;
    lobby.dragging = false;
    for (const id of ids)
      if (element.hasPointerCapture?.(id)) element.releasePointerCapture(id);
    element.classList.remove("dragging");
  };
  element.addEventListener("pointerdown", (e) => {
    if (!allowed() || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
    });
    pinch = distance();
    lobby.dragging = true;
    lobby.spin = 0;
    element.classList.add("dragging");
  });
  element.addEventListener("pointermove", (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    if (!allowed()) {
      reset();
      return;
    }
    e.preventDefault();
    const dx = e.clientX - previous.x,
      dy = e.clientY - previous.y;
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
    });
    if (pointers.size > 1) {
      const next = distance();
      if (pinch > 8 && next > 8)
        lobby.zoom = Math.max(0.65, Math.min(1.3, (lobby.zoom * pinch) / next));
      pinch = next;
      lobby.spin = 0;
    } else {
      lobby.angle += dx * 0.009;
      lobby.tilt = Math.max(-0.25, Math.min(0.45, lobby.tilt + dy * 0.003));
      lobby.spin = reducedMotion
        ? 0
        : Math.max(
            -2.5,
            Math.min(
              2.5,
              (dx * 0.009) / (Math.max(12, e.timeStamp - previous.time) / 1000),
            ),
          );
    }
  });
  const up = (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    if (e.type !== "pointerup" || e.timeStamp - previous.time > 100)
      lobby.spin = 0;
    pointers.delete(e.pointerId);
    pinch = distance();
    // Releasing a pinch should never become a surprise one-finger fling.
    if (pointers.size) lobby.spin = 0;
    lobby.dragging = pointers.size > 0;
    if (!pointers.size) element.classList.remove("dragging");
    if (element.hasPointerCapture?.(e.pointerId))
      element.releasePointerCapture(e.pointerId);
  };
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    element.addEventListener(name, up);
  element.addEventListener(
    "wheel",
    (e) => {
      if (!allowed()) return;
      e.preventDefault();
      lobby.zoom = Math.max(0.65, Math.min(1.3, lobby.zoom + e.deltaY * 0.001));
    },
    { passive: false },
  );
  element.addEventListener("keydown", (e) => {
    if (!allowed()) return;
    if (
      ![
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "+",
        "-",
        "Home",
      ].includes(e.key)
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    lobby.spin = 0;
    if (e.key === "ArrowLeft") lobby.angle -= Math.PI / 12;
    if (e.key === "ArrowRight") lobby.angle += Math.PI / 12;
    if (e.key === "ArrowUp" || e.key === "+")
      lobby.zoom = Math.max(0.65, lobby.zoom - 0.08);
    if (e.key === "ArrowDown" || e.key === "-")
      lobby.zoom = Math.min(1.3, lobby.zoom + 0.08);
    if (e.key === "Home") {
      lobby.angle = 0.2;
      lobby.zoom = 1;
      lobby.tilt = 0;
    }
  });
  return {
    reset,
    get pointerCount() {
      return pointers.size;
    },
  };
}
