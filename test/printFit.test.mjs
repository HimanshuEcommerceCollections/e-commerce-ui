import test from "node:test";
import assert from "node:assert/strict";
import { fitArea, sharpEnough, startScale } from "../src/components/daylora/shop/printFit.ts";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("the box on the mockup keeps each size's print shape and stays inside the staff area", () => {
  const area = { x: 0.3, y: 0.2, w: 0.4, h: 0.5 };
  for (const [w, h] of [[2700, 1100], [2400, 3000], [3600, 10800]]) {
    for (const aspect of [1, 0.75, 1.5]) {
      const box = fitArea(area, w, h, aspect, "center");
      close((box.w * aspect) / box.h, w / h);
      assert.ok(box.x >= area.x - 1e-9 && box.x + box.w <= area.x + area.w + 1e-9);
      assert.ok(box.y >= area.y - 1e-9 && box.y + box.h <= area.y + area.h + 1e-9);
    }
  }
  assert.equal(fitArea(area, 2700, 1100, 1, "top").y, area.y);
});

test("a print file is refused below the supplier floor", () => {
  assert.equal(sharpEnough(1200, 3600, 300, 100), true);
  assert.equal(sharpEnough(1100, 3600, 300, 100), false);
  assert.equal(sharpEnough(10, 3600, 300, undefined), true);
});

test("very long prints still reach the floor", () => {
  const scale = startScale(4000, 7200, 14400, 300, 100);
  assert.ok(sharpEnough(Math.round(7200 * scale), 7200, 300, 100));
  assert.equal(startScale(4000, 2000, 3000, 300, 100), 1);
  assert.equal(startScale(4000, 4000, 8000, 300, undefined), 0.5);
});
