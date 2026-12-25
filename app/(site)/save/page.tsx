import type { Metadata } from "next";
import { SaveScreen } from "@/components/save/SaveScreen";

export const metadata: Metadata = {
  title: "Save Backup · Bible Quest",
};

export default function SavePage() {
  return <SaveScreen />;
}
