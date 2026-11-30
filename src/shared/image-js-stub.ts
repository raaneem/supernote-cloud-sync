// esbuild alias target for the raster image library that
// supernote-typescript's svg/vector-ink/conversion modules import at module
// scope (see esbuild.config.mjs). The plugin deliberately keeps that library
// out of the bundle - the vendored rasterizer in note/notebook-rasterizer.ts
// exists for exactly that reason, and tests/worker-ownership-lifecycle.test.ts
// pins its absence from the lockfile - and the code paths this plugin uses
// (parseStrokes, deriveStrokeStyle, buildVectorInkPrimitives) never call into
// it. Aliasing the import to this stub satisfies the bundler; every export
// throws if actually invoked, so a future code path that DOES need the real
// library fails loudly at the call site instead of silently mis-rendering.
//
// NB: this file's contents must never name the stubbed package literally -
// tests/mobile-boundary.test.ts asserts the worker bundle does not contain
// that string.

const unavailable = (name: string) => (): never => {
  throw new Error(
    `${name} is not available in this bundle - it is provided by an excluded package stub.`,
  );
};

export const encodePng = unavailable("encodePng");
export const decodePng = unavailable("decodePng");
export const encode = unavailable("encode");
export const decode = unavailable("decode");

export class Image {
  constructor() {
    unavailable("Image")();
  }
}

export const ImageColorModel = {
  RGBA: "RGBA",
};
