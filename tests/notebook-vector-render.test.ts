import { describe, expect, it, vi } from "vitest";

import { drawPrimitives } from "../src/note/notebook-vector-render";
import type { VectorInkPrimitive } from "supernote-typescript/lib/vector-ink";

// A mock 2D context recording the calls drawPrimitives makes, so the
// primitive -> canvas mapping is testable without a real OffscreenCanvas
// (unavailable under vitest's node environment).
const mockContext = () => {
  const fills: { d: string; rule: string; style: unknown }[] = [];
  const strokes: { d: string; style: unknown; width: number }[] = [];
  const rects: { x: number; y: number; w: number; h: number; alpha: number }[] =
    [];
  const context = {
    fillStyle: "" as unknown,
    strokeStyle: "" as unknown,
    lineWidth: 0,
    lineCap: "",
    lineJoin: "",
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, alpha: this.globalAlpha });
    },
    fill(path: Path2D, rule: string) {
      fills.push({
        d: (path as unknown as { d: string }).d,
        rule,
        style: this.fillStyle,
      });
    },
    stroke(path: Path2D) {
      strokes.push({
        d: (path as unknown as { d: string }).d,
        style: this.strokeStyle,
        width: this.lineWidth,
      });
    },
  };
  return {
    context: context as unknown as OffscreenCanvasRenderingContext2D,
    fills,
    strokes,
    rects,
  };
};

// Path2D isn't available under node either; stub it to capture the path data.
vi.stubGlobal(
  "Path2D",
  class {
    d: string;
    constructor(d: string) {
      this.d = d;
    }
  },
);

describe("drawPrimitives", () => {
  it("fills a solid rect at full opacity", () => {
    const { context, rects } = mockContext();
    drawPrimitives(context, [
      {
        kind: "rect",
        x: 1,
        y: 2,
        width: 3,
        height: 4,
        color: "rgb(0,0,0)",
        fill: "solid",
      },
    ]);
    expect(rects).toEqual([{ x: 1, y: 2, w: 3, h: 4, alpha: 1 }]);
  });

  it("dims a hatch rect", () => {
    const { context, rects } = mockContext();
    drawPrimitives(context, [
      {
        kind: "rect",
        x: 0,
        y: 0,
        width: 5,
        height: 5,
        color: "rgb(0,0,0)",
        fill: "hatch",
      },
    ]);
    expect(rects[0]!.alpha).toBe(0.35);
  });

  it("fills a filledPath's rings with the evenodd rule", () => {
    const { context, fills } = mockContext();
    const primitive: VectorInkPrimitive = {
      kind: "filledPath",
      rings: [
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
      ],
      color: "rgb(128,128,128)",
    };
    drawPrimitives(context, [primitive]);
    expect(fills).toHaveLength(1);
    expect(fills[0]!.rule).toBe("evenodd");
    expect(fills[0]!.style).toBe("rgb(128,128,128)");
    expect(fills[0]!.d).toBe("M0 0L10 0L10 10Z");
  });

  it("strokes a strokedPath with round caps and the stroke's width/color", () => {
    const { context, strokes } = mockContext();
    const primitive: VectorInkPrimitive = {
      kind: "strokedPath",
      points: [
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ],
      color: "rgb(0,0,0)",
      width: 2.5,
    };
    drawPrimitives(context, [primitive]);
    expect(strokes).toHaveLength(1);
    expect(strokes[0]!.d).toBe("M1 2L3 4");
    expect(strokes[0]!.width).toBe(2.5);
    expect(strokes[0]!.style).toBe("rgb(0,0,0)");
    expect(context.lineCap).toBe("round");
    expect(context.lineJoin).toBe("round");
  });
});
