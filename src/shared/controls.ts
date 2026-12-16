export interface RunnerTouchHandlers {
  onTapOrSwipeUp: () => void;
  onSwipeDownStart: () => void;
  onSwipeDownEnd: () => void;
}

export function attachRunnerTouchControls(
  el: HTMLElement,
  handlers: RunnerTouchHandlers,
): () => void {
  let startY = 0;
  let swipedDown = false;
  let activePointerId: number | null = null;

  const onPointerDown = (e: PointerEvent) => {
    e.preventDefault();
    activePointerId = e.pointerId;
    startY = e.clientY;
    swipedDown = false;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    const dy = e.clientY - startY;
    if (dy > 28 && !swipedDown) {
      swipedDown = true;
      handlers.onSwipeDownStart();
    } else if (dy < -24 && swipedDown) {
      swipedDown = false;
      handlers.onSwipeDownEnd();
      handlers.onTapOrSwipeUp();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    if (swipedDown) {
      swipedDown = false;
      handlers.onSwipeDownEnd();
    } else {
      handlers.onTapOrSwipeUp();
    }
  };

  const onPointerCancel = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    if (swipedDown) {
      swipedDown = false;
      handlers.onSwipeDownEnd();
    }
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', onPointerUp);
  el.addEventListener('pointercancel', onPointerCancel);

  return () => {
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    el.removeEventListener('pointerup', onPointerUp);
    el.removeEventListener('pointercancel', onPointerCancel);
  };
}
