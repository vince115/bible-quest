"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * Draws its children only while they are on screen or close to it; otherwise an empty box keeps their place. Long lists of
 * cards use it, so that a page with hundreds of cards loads and holds only the few being looked at. `className` and
 * `style` must give the box its size.
 */
export function Nearby({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => setNear(entries[entries.length - 1].isIntersecting), { rootMargin: "300px 0px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className={className} style={style}>
      {near && children}
    </div>
  );
}
