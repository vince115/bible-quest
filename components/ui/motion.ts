// Less motion, for players who ask their device for it (prefers-reduced-motion). Three places honour it together:
// framer-motion through <MotionConfig> in AppShell, CSS through the media query in globals.css, and through this
// function everything that is moved by hand. What happens and when stays the same; only the movement goes.
let query: MediaQueryList | undefined;
export const lessMotion = (): boolean => typeof window !== "undefined" && (query ??= window.matchMedia("(prefers-reduced-motion: reduce)")).matches;
