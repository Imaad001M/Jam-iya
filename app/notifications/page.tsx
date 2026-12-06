import { Inbox } from "@/components/Inbox";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Inbox" };

export default function NotificationsPage() {
  return <Inbox />;
}
