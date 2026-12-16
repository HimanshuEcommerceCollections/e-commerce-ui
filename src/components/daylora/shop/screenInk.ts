export type Ink = "black" | "white";

/** Map a logo or photo to a transparent, one-ink stencil. The background is
 * knocked out before placement so it never covers the garment or the text. */
export function stencil(data: Uint8ClampedArray, ink: Ink, inverted: boolean) {
  const tone = ink === "white" ? 255 : 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const dark = (299 * data[i] + 587 * data[i + 1] + 114 * data[i + 2]) < 160000;
    const mark = data[i + 3] >= 128 && dark !== inverted;
    data[i] = data[i + 1] = data[i + 2] = tone;
    data[i + 3] = mark ? 255 : 0;
    if (mark) count++;
  }
  return count;
}

/** Remove anti-aliasing, including any colors introduced by emoji fonts. */
export function flattenInk(data: Uint8ClampedArray, ink: Ink) {
  const tone = ink === "white" ? 255 : 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = tone;
    data[i + 3] = data[i + 3] >= 128 ? 255 : 0;
    if (data[i + 3]) count++;
  }
  return count;
}
