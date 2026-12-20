// Both columns accept a tap, keyboard activation or a pointer drag. Normal
// button clicks remain available on devices without pointer events.
export function bindMatching(board, onPair, clearFeedback) {
  let selected, drag;
  const tile = (target) => target?.closest("button[data-side]:enabled");
  const opposite = (a, b) => a && b && a.dataset.side !== b.dataset.side;
  function select(button) {
    selected?.setAttribute("aria-pressed", "false");
    selected = button;
    button?.setAttribute("aria-pressed", "true");
    clearFeedback();
  }
  function pair(a, b) {
    const [en, pl] = a.dataset.side === "en" ? [a, b] : [b, a];
    select(null);
    onPair(Number(en.dataset.index), Number(pl.dataset.index));
  }
  board.addEventListener("click", (event) => {
    const button = tile(event.target);
    if (!button || (event.detail > 0 && suppressClick)) return;
    if (opposite(selected, button)) pair(selected, button);
    else select(button === selected ? null : button);
  });
  board.addEventListener("keydown", (event) => {
    if (event.key === "Escape") select(null);
  });

  // Capture on the source tile so a short tap still produces a native click.
  let suppressClick = false;
  board.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    const source = tile(event.target);
    if (!source || drag) return;
    source.setPointerCapture(event.pointerId);
    drag = { source, id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  function dropTarget(event) {
    const target = tile(
      document.elementFromPoint(event.clientX, event.clientY),
    );
    if (board.contains(target) && opposite(drag.source, target)) return target;
  }
  board.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7)
        return;
      select(drag.source);
      const ghost = document.createElement("span");
      ghost.className = "drag-label";
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = drag.source.textContent;
      board.append(ghost);
      drag.ghost = ghost;
    }
    drag.ghost.style.left = event.clientX + "px";
    drag.ghost.style.top = event.clientY + "px";
    drag.target?.classList.remove("drop-target");
    drag.target = dropTarget(event);
    drag.target?.classList.add("drop-target");
  });
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const { source, target, ghost } = drag;
    const drop = ghost && event.type === "pointerup" && dropTarget(event);
    drag = null;
    target?.classList.remove("drop-target");
    if (!ghost) return;
    ghost.remove();
    suppressClick = true;
    if (drop) pair(source, drop);
    else select(null);
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    board.addEventListener(name, endDrag);
}
