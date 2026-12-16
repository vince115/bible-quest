"use client";

import { createContext, useContext, type CSSProperties } from "react";
import { asset } from "@/game/assets";
import { picture, type PictureSize } from "@/game/images";

/** How large the cards drawn inside need their pictures; a screen that shows them small or up close says so here. */
export const PictureSizeContext = createContext<PictureSize>("standard");

/** A card's picture, filling its box, at the size the screen around it needs. If the light copy is missing, the original is shown. */
export function CardPicture({ src, alt, style, className = "absolute inset-0 h-full w-full object-cover" }: { src: string; alt: string; style?: CSSProperties; className?: string }) {
  const size = useContext(PictureSizeContext);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plain files, with their light copies made by scripts/images.mjs
    <img
      key={size}
      src={picture(src, size)}
      alt={alt}
      draggable={false}
      decoding="async"
      className={className}
      // Up close, the small copy (already there from the list the card was opened from) shows until the original has loaded.
      style={size === "full" ? { ...style, background: `center / cover no-repeat url(${picture(src, "thumb")})`, backgroundPosition: style?.objectPosition } : style}
      onError={(e) => {
        const img = e.currentTarget;
        if (img.dataset.original) return;
        img.dataset.original = "1";
        img.src = asset(src);
      }}
    />
  );
}
