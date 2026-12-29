interface Box { x: number; y: number; w: number; h: number }

/**
 * The print area on the mockup, kept in the print file's own shape. A wider or
 * taller box would show the design placed differently from how it prints.
 * `aspect` is the mockup's width / height.
 */
export function fitArea(area: Box, printWidth: number, printHeight: number, aspect: number, anchor: "top" | "center"): Box {
  const w = Math.min(area.w, (area.h * printWidth) / printHeight / aspect);
  const h = (w * aspect * printHeight) / printWidth;
  return { x: area.x + (area.w - w) / 2, y: anchor === "top" ? area.y : area.y + (area.h - h) / 2, w, h };
}

/** Whether a rendered print file still has enough pixels for its printed size. */
export function sharpEnough(width: number, printWidth: number, dpi: number | null, minDpi: number | undefined): boolean {
  return !minDpi || Math.round(((dpi ?? 300) * width) / printWidth) >= minDpi;
}

/** Share of the full print size to render at: up to `maxSide` pixels, or more when a very long print needs it to reach the floor. */
export function startScale(maxSide: number, printWidth: number, printHeight: number, dpi: number | null, minDpi: number | undefined): number {
  return Math.min(1, Math.max(maxSide / Math.max(printWidth, printHeight), (minDpi ?? 0) / (dpi ?? 300)));
}
