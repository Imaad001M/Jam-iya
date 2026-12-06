import { BankView } from "@/components/BankView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "The bank's view" };

// For the pitch: the bank's side, opened from the demo panel. Not in the main nav.
export default function BankPage() {
  return <BankView />;
}
