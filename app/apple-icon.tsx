// The home-screen icon for iPhone and iPad (180 x 180 PNG). iOS rounds the
// corners itself, so the tile is square.
import { ImageResponse } from "next/og";
import { Mark } from "./brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<Mark size={180} rounded={false} />, size);
}
