// The picture shown when a link to the demo is shared (WhatsApp, LinkedIn,
// Slack): 1200 x 630. The headline, then the tagline strip from the welcome
// page: English in ivory, Arabic in gold.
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
const TAGLINE_EN = "Good Things Go Around.";
const TAGLINE_AR = "الخير يدور.";
const AR_WORDS = ["الخير", "يدور"]; // first word, second word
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

export default async function OpenGraphImage() {
  const [display, body, arabic] = await Promise.all([
    googleFont("Fraunces", 600, DISPLAY_TEXT),
    googleFont("Figtree", 500, BODY_TEXT),
    googleFont("IBM Plex Sans Arabic", 600, TAGLINE_AR),
  ]);
  const fonts = [
    ...(display ? [{ name: "Fraunces", data: display, weight: 600 as const }] : []),
    ...(body ? [{ name: "Figtree", data: body, weight: 500 as const }] : []),
    ...(arabic ? [{ name: "IBM Plex Sans Arabic", data: arabic, weight: 600 as const }] : []),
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
            {/* The image library lays text out left to right only, so the Arabic
                words are placed by hand in reading order from the right:
                the full stop, then "يدور", then "الخير". */}
            <div style={{ display: "flex", alignItems: "baseline", gap: 14, fontFamily: "IBM Plex Sans Arabic", fontSize: 40, fontWeight: 600, color: BRAND.gold }}>
              <span style={{ display: "flex" }}>
                <span>.</span>
                <span>{AR_WORDS[1]}</span>
              </span>
              <span>{AR_WORDS[0]}</span>
            </div>
          </div>
        </div>
      </div>
  );

  // A font the image library cannot read must not break the build: try with
  // every font, then without the Arabic one, then with the default font only.
  const attempts = [fonts, fonts.filter((f) => f.name !== "IBM Plex Sans Arabic"), []];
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
