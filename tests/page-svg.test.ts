import { describe, expect, it } from "vitest";

import { buildPageSvg } from "../src/note/page-svg";
import type { VectorInkPrimitive } from "supernote-typescript/lib/vector-ink";

const PNG_BYTES = new Uint8Array([1, 2, 3, 4, 5]);

describe("buildPageSvg", () => {
  it("embeds the background PNG as a data URI sized to the page", () => {
    const svg = buildPageSvg(100, 200, PNG_BYTES, []);
    expect(svg).toContain('viewBox="0 0 100 200"');
    expect(svg).toContain(
      `<image href="data:image/png;base64,${Buffer.from(PNG_BYTES).toString("base64")}" width="100" height="200"/>`,
    );
  });

  it("draws a stroked path with round caps and the stroke's own width/color", () => {
    const primitives: VectorInkPrimitive[] = [
      {
        kind: "strokedPath",
        points: [
          { x: 1, y: 2 },
          { x: 3.456, y: 4 },
        ],
        color: "rgb(0,0,0)",
        width: 2.5,
      },
    ];
    const svg = buildPageSvg(100, 100, PNG_BYTES, primitives);
    expect(svg).toContain(
      '<path d="M1 2L3.46 4" fill="none" stroke="rgb(0,0,0)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    );
  });

  it("draws filled rings with the evenodd rule and closes each ring", () => {
    const primitives: VectorInkPrimitive[] = [
      {
        kind: "filledPath",
        rings: [
          [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
          ],
        ],
        color: "rgb(128,128,128)",
      },
    ];
    const svg = buildPageSvg(100, 100, PNG_BYTES, primitives);
    expect(svg).toContain(
      '<path d="M0 0L10 0L10 10Z" fill="rgb(128,128,128)" fill-rule="evenodd"/>',
    );
  });

  it("draws rects, dimming hatch-filled ones", () => {
    const primitives: VectorInkPrimitive[] = [
      {
        kind: "rect",
        x: 1,
        y: 2,
        width: 3,
        height: 4,
        color: "rgb(0,0,0)",
        fill: "solid",
      },
      {
        kind: "rect",
        x: 5,
        y: 6,
        width: 7,
        height: 8,
        color: "rgb(0,0,0)",
        fill: "hatch",
      },
    ];
    const svg = buildPageSvg(100, 100, PNG_BYTES, primitives);
    expect(svg).toContain(
      '<rect x="1" y="2" width="3" height="4" fill="rgb(0,0,0)"/>',
    );
    expect(svg).toContain(
      '<rect x="5" y="6" width="7" height="8" fill="rgb(0,0,0)" fill-opacity="0.35"/>',
    );
  });

  it("escapes attribute values in colors", () => {
    const primitives: VectorInkPrimitive[] = [
      {
        kind: "strokedPath",
        points: [{ x: 0, y: 0 }],
        color: 'rgb(0,0,0)" onload="alert(1)',
        width: 1,
      },
    ];
    const svg = buildPageSvg(100, 100, PNG_BYTES, primitives);
    expect(svg).not.toContain('onload="alert');
    expect(svg).toContain("&quot;");
  });
});
