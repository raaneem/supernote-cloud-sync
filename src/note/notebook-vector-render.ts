import type { SupernoteX } from "supernote-typescript/lib/parsing";
import type { IStrokePoint } from "supernote-typescript/lib/strokes";
import {
  buildVectorInkBackgroundNote,
  buildVectorInkPrimitives,
  prepareVectorInkPages,
  type VectorInkPrimitive,
} from "supernote-typescript/lib/vector-ink";

import {
  rasterizeNotebookPage,
  type BitmapBackgroundDecoder,
  type RasterizedNotebookPage,
} from "./notebook-rasterizer";

// Renders a notebook page to pixels with its pen strokes drawn as real
// vector paths on a canvas, over the raster background (templates/images,
// ink layers removed). The canvas anti-aliases the strokes, so they render
// smooth - unlike the device's 1-bit RLE ink raster, which reads as
// "dotted / no anti-aliasing" when scaled. Returns null when the page has
// no trustworthy vector ink, so the caller falls back to the plain raster.
//
// This is the same technique the other Supernote viewer uses (draw vector
// strokes into a raster at render time) rather than handing the browser an
// SVG <img> and depending on its rasterizer - which under Obsidian's GPU
// compositing came out aliased. Worker-safe: OffscreenCanvas + Path2D, no
// image-js, no obsidian.

const pointsToPath = (points: readonly IStrokePoint[]): string => {
  const [first, ...rest] = points;
  if (!first) return "";
  const coord = (value: number): string => {
    const rounded = Math.round(value * 100) / 100;
    return Object.is(rounded, -0) ? "0" : String(rounded);
  };
  return (
    `M${coord(first.x)} ${coord(first.y)}` +
    rest.map((point) => `L${coord(point.x)} ${coord(point.y)}`).join("")
  );
};

export const drawPrimitives = (
  context: OffscreenCanvasRenderingContext2D,
  primitives: readonly VectorInkPrimitive[],
): void => {
  for (const primitive of primitives) {
    if (primitive.kind === "rect") {
      context.fillStyle = primitive.color;
      // 'hatch' is a cross-hatch heading background; a reduced opacity
      // approximates "visibly non-solid" without a pattern per page.
      context.globalAlpha = primitive.fill === "hatch" ? 0.35 : 1;
      context.fillRect(
        primitive.x,
        primitive.y,
        primitive.width,
        primitive.height,
      );
      context.globalAlpha = 1;
    } else if (primitive.kind === "filledPath") {
      context.fillStyle = primitive.color;
      const d = primitive.rings
        .map((ring) => `${pointsToPath(ring)}Z`)
        .join(" ");
      context.fill(new Path2D(d), "evenodd");
    } else {
      context.strokeStyle = primitive.color;
      context.lineWidth = primitive.width;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.stroke(new Path2D(pointsToPath(primitive.points)));
    }
  }
};

export const renderVectorPage = async (
  note: SupernoteX,
  pageNumber: number,
  decodeBitmapBackground: BitmapBackgroundDecoder,
): Promise<RasterizedNotebookPage | null> => {
  const vectorPages = prepareVectorInkPages(note, [pageNumber], 1);
  const vectorPage = vectorPages[0];
  if (!vectorPage?.useVectorInk) {
    return null;
  }

  const backgroundNote = buildVectorInkBackgroundNote(note, vectorPages);
  const backgroundPage = backgroundNote.pages[pageNumber - 1]!;
  const background = await rasterizeNotebookPage(
    note.pageWidth,
    note.pageHeight,
    {
      pageStyle: backgroundPage.PAGESTYLE,
      layerSequence: backgroundPage.LAYERSEQ,
      layers: Object.fromEntries(
        backgroundPage.LAYERSEQ.map((name) => [name, backgroundPage[name]]),
      ),
    },
    decodeBitmapBackground,
  );

  const canvas = new OffscreenCanvas(note.pageWidth, note.pageHeight);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("Supernote worker cannot create a 2D canvas");
  }
  context.putImageData(
    new ImageData(background.pixels, background.width, background.height),
    0,
    0,
  );
  drawPrimitives(
    context,
    buildVectorInkPrimitives(vectorPage.strokes, vectorPage.styles),
  );

  return {
    width: note.pageWidth,
    height: note.pageHeight,
    pixels: context.getImageData(0, 0, note.pageWidth, note.pageHeight).data,
  };
};
