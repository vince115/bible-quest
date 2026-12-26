// One framing rule for every card illustration, so all characters stand at the same size and height on their cards.
// Each picture only records where its figure is (measured on the square source image, as fractions of its size);
// the crop, zoom and zoom origin are worked out here.

/**
 * Where the figure is in the source image: body centre-line, top of the head, and the feet (0–1).
 * size: draw this figure bigger than the shared target (Goliath is a giant); his head then rises toward the top.
 * gaze: which way the figure looks; the figure is set off-centre the other way, leaving open space in front of
 * the eyes (lead room).
 */
export interface Figure {
  cx: number;
  head: number;
  feet: number;
  size?: number;
  /** Where the figure looks: it is placed off the middle, leaving room there. "center" (facing the viewer) keeps it in the middle. */
  gaze?: "left" | "right" | "center";
  /**
   * Rule of thirds: the face in the picture. It is set near the upper crossing of the thirds, on the side away from the
   * gaze, instead of on the shared target. at: another place across the card, when a third would push what the figure holds off it.
   */
  focus?: { x: number; y: number; at?: number };
  /**
   * For a picture with too little sky above the head: zooming alone leaves the head up beside the name and HP. The
   * picture is moved down until the head is where the others' are, and its own sky is mirrored into the gap.
   */
  lower?: true;
}

/** The card face is taller than wide; a square picture filling its height is this many face-widths wide. */
const IMAGE_WIDTH = 1.436;
/** Target on the card face: top of the head at 16% from the top, head-to-feet spanning 95% of the face height. */
const HEAD_AT = 0.16;
const FIGURE_HEIGHT = 0.95;
/** Lead room: the figure's centre-line sits this far from the middle, away from where it is looking. */
const LEAD = 0.08;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

/** Height of the eyes with a focus: near the upper third of the picture between the card's name and its text. */
const FOCUS_AT = 0.25;

/** A picture made smaller is first cut wider than the face, so that it still reaches both sides (in face-widths). */
const widthAt = (scale: number) => Math.max(1, 1 / scale);

/** The zoom, the crop and how far the picture is moved down, which frameFigure and figureOnFace share. */
function place({ cx, head, feet, size = 1, gaze = "right", focus, lower }: Figure) {
  // Zoom so the figure reaches the target height. Never below 1, so the picture always covers the face; but someone who
  // crouches is short from head to feet and drawn large, and with a focus may be made smaller, down to the face's width.
  const scale = Math.max(focus ? 0.72 : 1, (FIGURE_HEIGHT * size) / (feet - head));
  if (focus) {
    const third = focus.at ?? (gaze === "center" ? 0.5 : gaze === "right" ? 1 / 3 : 2 / 3);
    const wide = widthAt(scale);
    const x = clamp((IMAGE_WIDTH * focus.x - (0.5 + (third - 0.5) / scale) + (1 - wide) / 2) / (IMAGE_WIDTH - wide), 0, 1);
    const down = FOCUS_AT - focus.y * scale;
    return { scale, x, oy: scale > 1 ? clamp(down / (1 - scale), 0, 1) : 0, drop: Math.max(0, down) };
  }
  // A bigger figure keeps its feet where the others' are, so its head sits higher.
  const headAt = HEAD_AT - (size - 1) * FIGURE_HEIGHT * 0.3;
  // Horizontal crop that puts the figure's centre-line just off the middle, leaving space where it looks.
  const target = gaze === "center" ? 0.5 : gaze === "right" ? 0.5 - LEAD : 0.5 + LEAD;
  const x = clamp((IMAGE_WIDTH * cx - target) / (IMAGE_WIDTH - 1), 0, 1);
  // Vertical zoom origin that puts the head at the target; kept inside the face so no gap opens at the top.
  const oy = scale > 1 ? clamp((headAt - head * scale) / (1 - scale), 0, 1) : 0.5;
  const top = oy + (head - oy) * scale;
  return { scale, x, oy, drop: lower ? Math.max(0, headAt - top) : 0 };
}

/** How far the picture is moved down (fraction of the face) to bring the face to its place; its own sky is mirrored into the gap. */
export const dropOf = (figure: Figure) => place(figure).drop;

/** How much that mirrored sky is stretched, so that it is only the sky above the head and never the head itself. */
export function skyStretchOf(figure: Figure) {
  const { drop } = place(figure);
  const sky = figureOnFace(figure).top - drop;
  return drop > 0 ? Math.max(1, drop / (sky * 0.92)) : 1;
}

/** Where a picture smaller than the face ends (fraction of the face, before dropOf); undefined when it covers the face. */
export const groundOf = (figure: Figure) => { const { scale } = place(figure); return scale < 1 ? scale : undefined; };

/** CSS for an <img> filling the card face (object-fit: cover) so the figure lands on its target (before dropOf). */
export function frameFigure(figure: Figure) {
  const { scale, x, oy } = place(figure);
  const wide = widthAt(scale);
  return {
    ...(wide > 1 && { width: pct(wide), maxWidth: "none", left: pct((1 - wide) / 2) }),
    objectPosition: `${pct(x)} 50%`,
    transform: `scale(${Math.round(scale * 1000) / 1000})`,
    transformOrigin: `50% ${pct(oy)}`,
  };
}

/** Where the figure ends up on the card face (fractions of the face): its centre-line, head and feet. */
export function figureOnFace(figure: Figure): { x: number; top: number; bottom: number } {
  const { cx, head, feet } = figure;
  const { scale, x, oy, drop } = place(figure);
  // object-fit: cover puts the square picture's left edge x·(width−1) face-widths (or a little more, see widthAt) off the face; then the zoom.
  const wide = widthAt(scale);
  const faceX = (1 - wide) / 2 + IMAGE_WIDTH * cx - x * (IMAGE_WIDTH - wide);
  const zoom = (v: number, origin: number) => origin + (v - origin) * scale;
  return { x: zoom(faceX, 0.5), top: zoom(head, oy) + drop, bottom: zoom(feet, oy) + drop };
}
