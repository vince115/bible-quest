import type { Metadata } from "next";
import { BattlefieldLab } from "@/components/lab/BattlefieldLab";

export const metadata: Metadata = {
  title: "Battlefield Perspective Lab · Bible Quest",
  robots: { index: false, follow: false },
};

/** An experiment, not part of the game. A page.lab.tsx is only a page when NEXT_PUBLIC_LAB=1 (next.config.ts). */
export default function Page() {
  return <BattlefieldLab />;
}
