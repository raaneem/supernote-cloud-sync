import type { IStrokePoint } from "supernote-typescript/lib/strokes";
import type { VectorInkPrimitive } from "supernote-typescript/lib/vector-ink";

// Builds one standalone SVG document for a notebook page: the rasterized
// background (templates/images, ink layers already removed by the caller)
// embedded as a PNG data URI, with the page's pen strokes drawn as real
// vector elements on top - so the page stays crisp at any zoom.
//
// Vendored rather than taken from supernote-typescript's svg.ts: that
// module imports pdf.js (for recognitionCoordinateScale), which pulls
// pdf-lib - and pdf-lib is banned from the notebook worker bundle (see
// esbuild.config.mjs's assertAbsent). The recognition-text overlay svg.ts
// adds is invisible/search-only and meaningless inside the plugin's own
// reader, so this builder leaves it out. Pure and worker-safe.

const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Base64 without Buffer (Node-only) or btoa (call-stack-limited on large
// inputs) - same reasoning as supernote-typescript's own helper.
const encodeBase64 = (bytes: Uint8Array): string => {
  const chars: string[] = [];
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index]!;
    const b = bytes[index + 1];
    const c = bytes[index + 2];
    chars.push(BASE64_CHARS[a >> 2]!);
    chars.push(BASE64_CHARS[((a & 0x03) << 4) | ((b ?? 0) >> 4)]!);
    chars.push(
      b === undefined
        ? "="
        : BASE64_CHARS[((b & 0x0f) << 2) | ((c ?? 0) >> 6)]!,
    );
    chars.push(c === undefined ? "=" : BASE64_CHARS[c & 0x3f]!);
  }
  return chars.join("");
};

// Two decimals keeps dense pages' path data compact without visible
// coordinate loss at page scale.
const coord = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

const pointsToPath = (points: readonly IStrokePoint[]): string => {
  const [first, ...rest] = points;
  if (!first) return "";
  return (
    `M${coord(first.x)} ${coord(first.y)}` +
    rest.map((point) => `L${coord(point.x)} ${coord(point.y)}`).join("")
  );
};

const escapeAttr = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export const buildPageSvg = (
  width: number,
  height: number,
  backgroundPng: Uint8Array,
  primitives: readonly VectorInkPrimitive[],
): string => {
  // viewBox only, no fixed width/height: an <img> sizing this SVG then
  // rasterizes it at the DISPLAY size (resolution-independent), instead of
  // rasterizing once at a fixed intrinsic size and magnifying that bitmap
  // when the page is shown larger (fit-width on a wide viewport, or zoom) -
  // which read as "dotted" strokes. The viewBox still gives the <img> its
  // intrinsic aspect ratio.
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`,
    `<image href="data:image/png;base64,${encodeBase64(backgroundPng)}" width="${width}" height="${height}"/>`,
  ];
  for (const primitive of primitives) {
    if (primitive.kind === "rect") {
      // 'hatch' is a cross-hatch heading background; a reduced opacity
      // approximates "visibly non-solid" without a pattern def per page.
      const opacity = primitive.fill === "hatch" ? ' fill-opacity="0.35"' : "";
      parts.push(
        `<rect x="${coord(primitive.x)}" y="${coord(primitive.y)}" width="${coord(primitive.width)}" height="${coord(primitive.height)}" fill="${escapeAttr(primitive.color)}"${opacity}/>`,
      );
    } else if (primitive.kind === "filledPath") {
      const d = primitive.rings
        .map((ring) => `${pointsToPath(ring)}Z`)
        .join(" ");
      parts.push(
        `<path d="${d}" fill="${escapeAttr(primitive.color)}" fill-rule="evenodd"/>`,
      );
    } else {
      parts.push(
        `<path d="${pointsToPath(primitive.points)}" fill="none" stroke="${escapeAttr(primitive.color)}" stroke-width="${coord(primitive.width)}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }
  parts.push("</svg>");
  return parts.join("");
};
