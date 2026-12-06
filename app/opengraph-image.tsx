// The picture shown when a link to the demo is shared (WhatsApp, LinkedIn,
// Slack): 1200 x 630. The headline, then the tagline strip from the welcome
// page: English in ivory, Arabic in gold.
//
// The site's fonts (Fraunces, Figtree) are fetched from Google Fonts when the
// image is built. If that fails or is slow, the image is built with the
// default font instead, so the build never breaks.
//
// The Arabic tagline is a picture (assets/og-tagline-ar.png): the image
// library cannot read Noto Naskh Arabic, the welcome page's font, and lays
// text out left to right only. The picture was drawn by a browser in that
// font, weight 600, in Omani Gold, at three times the size used here.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND, Mark } from "./brand";

export const alt = "Jam'iya: save every month, get it all at once. A savings circle the bank holds for you.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HEADLINE = "Save every month. Get it all at once.";
const LINE = "A savings circle the bank holds for you.";
// Every letter each font must carry (Google sends only these).
const TAGLINE_EN = "Good Things Go Around.";
const TAGLINE_AR = "الخير يدور.";
// The Arabic tagline picture: 502 x 204 pixels, drawn at 120px, shown at 40px.
const AR_IMAGE = { width: 502 / 3, height: 204 / 3 };
const DISPLAY_TEXT = `${HEADLINE} ${TAGLINE_EN} Jam'iya`;
const BODY_TEXT = `${LINE} Demo with simulated data`;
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

/** The Arabic tagline picture as base64. Null if the file is missing. */
async function arabicTagline(): Promise<string | null> {
  "use cache"; // read once at build
  try {
    return await readFile(join(process.cwd(), "assets/og-tagline-ar.png"), "base64");
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const [display, body, arabic] = await Promise.all([
    googleFont("Fraunces", 600, DISPLAY_TEXT),
    googleFont("Figtree", 500, BODY_TEXT),
    arabicTagline(),
  ]);
  const fonts = [
    ...(display ? [{ name: "Fraunces", data: display, weight: 600 as const }] : []),
    ...(body ? [{ name: "Figtree", data: body, weight: 500 as const }] : []),
  ];

  const picture = (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: BRAND.emerald,
          color: BRAND.ivory,
          fontFamily: "Figtree",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Mark size={56} />
            <span style={{ fontFamily: "Fraunces", fontSize: 40, fontWeight: 600 }}>Jam&apos;iya</span>
          </div>
          <span style={{ fontSize: 22, opacity: 0.6 }}>Demo with simulated data</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <span style={{ fontFamily: "Fraunces", fontSize: 76, fontWeight: 600, lineHeight: 1.05, letterSpacing: -1, maxWidth: 980 }}>
            {HEADLINE}
          </span>
          <span style={{ fontSize: 32, color: BRAND.gold }}>{LINE}</span>
        </div>
        <div style={{ display: "flex" }}>
          {/* The tagline strip, as on the welcome page */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 40,
              padding: "18px 28px",
              borderRadius: 16,
              background: BRAND.charcoal,
            }}
          >
            <span style={{ fontFamily: "Fraunces", fontSize: 40, fontWeight: 600, color: BRAND.ivory }}>{TAGLINE_EN}</span>
            {arabic ? (
              <img src={`data:image/png;base64,${arabic}`} width={AR_IMAGE.width} height={AR_IMAGE.height} alt={TAGLINE_AR} />
            ) : null}
          </div>
        </div>
      </div>
  );

  // A font the image library cannot read must not break the build: try with
  // the site's fonts, then with the default font only.
  const attempts = [fonts, []];
  for (const set of attempts) {
    try {
      const png = await new ImageResponse(picture, { ...size, fonts: set.length ? set : undefined }).arrayBuffer();
      return new Response(png, { headers: { "Content-Type": contentType } });
    } catch {
      // try the next, simpler set
    }
  }
  return new ImageResponse(picture, size);
}
