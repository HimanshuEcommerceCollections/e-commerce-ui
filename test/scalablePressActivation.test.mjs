import test from "node:test";
import assert from "node:assert/strict";
import { artworkProblem, marginProblem, suggestedPrice } from "../src/components/admin/integrations/scalablePressActivation.ts";

test("a default file or working customer personalization is required", () => {
  for (const uploads of [true, false]) {
    assert.ok(artworkProblem(false, false, uploads));
    assert.equal(artworkProblem(true, false, uploads), null);
    assert.equal(artworkProblem(true, true, uploads), null);
  }
  assert.ok(artworkProblem(false, true, false));
  assert.equal(artworkProblem(false, true, true), null);
});

test("the price excludes shipping from markup but must cover total cost", () => {
  const price = suggestedPrice(16.41, 8.10, 50);
  assert.equal(price, 12.47);
  assert.match(marginProblem("red", price, 16.41), /16.41/);
  assert.ok(marginProblem("red", 16.40, 16.41));
  assert.equal(marginProblem("red", 16.41, 16.41), null);
  assert.equal(marginProblem("blue", 19, 16.41), null);
  assert.ok(marginProblem("blue", 19, null));
});
