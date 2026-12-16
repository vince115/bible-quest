import { asset } from "./assets";

/**
 * How large a picture is needed: "thumb" in the card gallery and the collection, "standard" for cards in battle, "full"
 * (the original) for a card looked at up close.
 */
export type PictureSize = "thumb" | "standard" | "full";

/**
 * The URL of a picture at a size, given the original's path under /public ("/cards/adam.jpg"). The light copies are made
 * by scripts/images.mjs and always come with the site (/img/...), not from NEXT_PUBLIC_ASSET_BASE, so new art needs no
 * extra upload. Keep the names in step with that script.
 */
export function picture(path: string, size: PictureSize): string {
  if (size === "full") return asset(path);
  const [file, query] = path.split("?");
  return `/img${file.replace(/\.\w+$/, "")}-${size}.webp${query ? `?${query}` : ""}`;
}
