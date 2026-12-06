import { JoinFlow } from "@/components/JoinFlow";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Join a circle" };

export default function JoinPage() {
  // AI texts are on only when a key is set (read at build, like the rest of the
  // AI setup: add a key, then rebuild). The consent text says what is shared.
  const aiOn = !!process.env.ANTHROPIC_API_KEY;
  return <JoinFlow aiOn={aiOn} />;
}
