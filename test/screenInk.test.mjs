import test from "node:test";
import assert from "node:assert/strict";
import { flattenInk, stencil } from "../src/components/daylora/shop/screenInk.ts";

test("a color logo becomes a one-ink stencil without printing the background", () => {
  const data = new Uint8ClampedArray([200, 0, 0, 255, 254, 254, 254, 255, 0, 0, 0, 0]);
  const inverse = data.slice();
  assert.equal(stencil(data, "white", false), 1);
  assert.deepEqual([...data], [255, 255, 255, 255, 255, 255, 255, 0, 255, 255, 255, 0]);
  assert.equal(stencil(inverse, "black", true), 1);
  assert.deepEqual([...inverse], [0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0]);
});

test("flattening removes anti-aliasing and colors outside the quoted ink", () => {
  const data = new Uint8ClampedArray([255, 192, 50, 128, 100, 100, 100, 127]);
  assert.equal(flattenInk(data, "black"), 1);
  assert.deepEqual([...data], [0, 0, 0, 255, 0, 0, 0, 0]);
  assert.equal(flattenInk(new Uint8ClampedArray(16), "white"), 0);
});
