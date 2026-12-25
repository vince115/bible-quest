import { useLayoutEffect, useRef } from "react";

/** Where an element is in the battlefield, before any transform (a card that shakes or lies down still counts as in place). */
function placeIn(field: HTMLElement, el: HTMLElement) {
  let [x, y] = [0, 0];
  for (let e: HTMLElement | null = el; e && e !== field; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft + (e === el ? 0 : e.clientLeft);
    y += e.offsetTop + (e === el ? 0 : e.clientTop);
  }
  return { x, y };
}

/** Tells every card on the table where the middle of the battlefield is, so that one camera sees them all (battlefield.css). */
export function useCamera() {
  const field = useRef<HTMLElement>(null);
  const aim = () => {
    const main = field.current;
    if (!main) return;
    const [midX, midY] = [main.clientWidth / 2, main.clientHeight / 2];
    const found = [...main.querySelectorAll<HTMLElement>(".bq-lying")].map((el) => {
      const { x, y } = placeIn(main, el);
      return { el, x: x + el.offsetWidth / 2, near: y + el.offsetHeight };
    });
    for (const { el, x, near } of found) {
      el.style.setProperty("--dx", `${midX - x}px`);
      el.style.setProperty("--dy", `${midY - near}px`);
    }
    // The lines of a row run between its cards.
    for (const mat of found.filter(({ el }) => el.classList.contains("bq-row-mat"))) {
      const card = found.findLast(({ el }) => el !== mat.el && mat.el.parentElement!.contains(el));
      if (card) mat.el.style.setProperty("--phase", `${card.x - mat.x}px`);
    }
  };
  // After every render, before it is painted: cards come, go and change places.
  useLayoutEffect(aim);
  // And whenever something changes size without a render (the window, Safari's address bar, a font that arrives).
  useLayoutEffect(() => {
    const main = field.current;
    if (!main) return;
    const sizes = new ResizeObserver(aim);
    for (const el of [main, ...main.children]) sizes.observe(el);
    return () => sizes.disconnect();
  });
  return field;
}
