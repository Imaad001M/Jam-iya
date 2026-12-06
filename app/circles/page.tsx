import { MyCircles } from "@/components/Home";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My circles" };

export default function MyCirclesPage() {
  return <MyCircles />;
}
