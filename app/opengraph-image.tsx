// The picture shown when a link to the demo is shared (WhatsApp, LinkedIn,
// Slack): 1200 x 630. Text on the left, the payout ring on the right, as in
// the app: six seats around the payout, yours in gold.
//
// The site's fonts (Fraunces, Figtree) are fetched from Google Fonts when the
// image is built. If that fails or is slow, the image is built with the
// default font instead, so the build never breaks.
import { ImageResponse } from "next/og";
import { BRAND, Mark } from "./brand";

export const alt = "Jam'iya: save every month, get it all at once. A savings circle the bank holds for you.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HEADLINE = "Save every month. Get it all at once.";
const LINE = "A savings circle the bank holds for you.";
// Every letter each font must carry (Google sends only these).
const DISPLAY_TEXT = `${HEADLINE} Jam'iya OMR 300`;
const BODY_TEXT = `${LINE} Demo with simulated data Payout You`;
const FONT_TIMEOUT_MS = 4000;

/** One weight of a Google font as TrueType, only the letters we use. Null if it can't be had. */
async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  "use cache"; // fetched once at build, so the image is a static file
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(FONT_TIMEOUT_MS) })).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src, { signal: AbortSignal.timeout(FONT_TIMEOUT_MS) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

// The ring: six seats around the payout. Seat 0 is you (gold), two are paid (jade).
const RING = 380;
const SEAT = 84;
const RADIUS = 140;
const SEATS = [0, 1, 2, 3, 4, 5].map((i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 3;
  return { x: RING / 2 + RADIUS * Math.cos(a) - SEAT / 2, y: RING / 2 + RADIUS * Math.sin(a) - SEAT / 2, i };
});
const PAID = new Set([2, 4]);

export default async function OpenGraphImage() {
  const [display, body] = await Promise.all([
    googleFont("Fraunces", 600, DISPLAY_TEXT),
    googleFont("Figtree", 500, BODY_TEXT),
  ]);
  const fonts = [
    ...(display ? [{ name: "Fraunces", data: display, weight: 600 as const }] : []),
    ...(body ? [{ name: "Figtree", data: body, weight: 500 as const }] : []),
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: BRAND.emerald,
          color: BRAND.ivory,
          fontFamily: "Figtree",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", width: 620 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Mark size={56} />
            <span style={{ fontFamily: "Fraunces", fontSize: 40, fontWeight: 600 }}>Jam&apos;iya</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <span style={{ fontFamily: "Fraunces", fontSize: 72, fontWeight: 600, lineHeight: 1.05, letterSpacing: -1 }}>{HEADLINE}</span>
            <span style={{ fontSize: 32, color: BRAND.gold }}>{LINE}</span>
          </div>
          <span style={{ fontSize: 22, color: BRAND.ivory, opacity: 0.6 }}>Demo with simulated data</span>
        </div>

        <div style={{ display: "flex", position: "relative", width: RING, height: RING }}>
          {/* The circle the seats sit on */}
          <div
            style={{
              position: "absolute",
              left: RING / 2 - RADIUS,
              top: RING / 2 - RADIUS,
              width: RADIUS * 2,
              height: RADIUS * 2,
              borderRadius: RADIUS,
              border: `2px solid ${BRAND.jade}`,
            }}
          />
          {/* The payout in the middle */}
          <div
            style={{
              position: "absolute",
              left: RING / 2 - 86,
              top: RING / 2 - 86,
              width: 172,
              height: 172,
              borderRadius: 86,
              background: BRAND.ivory,
              color: BRAND.charcoal,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span style={{ fontSize: 20, opacity: 0.7 }}>Payout</span>
            <span style={{ fontFamily: "Fraunces", fontSize: 32, fontWeight: 600, whiteSpace: "nowrap" }}>OMR 300</span>
          </div>
          {SEATS.map(({ x, y, i }) => {
            const you = i === 0;
            const paid = PAID.has(i);
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: x,
                  top: y,
                  width: SEAT,
                  height: SEAT,
                  borderRadius: SEAT / 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: you ? BRAND.gold : paid ? BRAND.jade : BRAND.emerald,
                  border: `3px solid ${you ? BRAND.gold : paid ? BRAND.jade : BRAND.ivory}`,
                  color: you ? BRAND.charcoal : BRAND.ivory,
                  fontSize: 22,
                }}
              >
                {you ? "You" : ""}
              </div>
            );
          })}
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
