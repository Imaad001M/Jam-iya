// The picture shown when a link to the demo is shared (WhatsApp, LinkedIn,
// Slack): 1200 x 630, in the app's colours.
import { ImageResponse } from "next/og";
import { BRAND, Mark } from "./brand";

export const alt = "Jam'iya: a savings circle the bank holds for you";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: BRAND.emerald,
          color: BRAND.ivory,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <Mark size={88} />
          <span style={{ fontSize: 56, fontWeight: 600 }}>Jam&apos;iya</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <span style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.1, maxWidth: 900 }}>
            Save every month. Get it all at once.
          </span>
          <span style={{ fontSize: 34, color: BRAND.gold }}>A savings circle the bank holds for you.</span>
        </div>
        <span style={{ fontSize: 24, opacity: 0.7 }}>Demo with simulated data</span>
      </div>
    ),
    size,
  );
}
