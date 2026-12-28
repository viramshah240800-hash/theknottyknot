import assert from "node:assert/strict";
import test from "node:test";
import {
  braceletChainSlots,
  reorderBraceletCharms,
  spreadBraceletCharms,
} from "../src/utils/braceletChain.js";

test("the bracelet chain has exactly eight distinct charm positions", () => {
  assert.equal(braceletChainSlots.length, 8);
  assert.equal(
    new Set(braceletChainSlots.map(({ x, y }) => `${x},${y}`)).size,
    8,
  );
});

test("charm positions wrap around all sides of the closed oval", () => {
  assert.ok(braceletChainSlots.some(({ x }) => x < 20));
  assert.ok(braceletChainSlots.some(({ x }) => x > 80));
  assert.ok(braceletChainSlots.some(({ y }) => y < 15));
  assert.ok(braceletChainSlots.some(({ y }) => y > 70));
});

test("spreading charms across the chain keeps them evenly spaced", () => {
  const charms = [
    { key: "star", slot: 0 },
    { key: "heart", slot: 1 },
    { key: "daisy", slot: 2 },
  ];

  assert.deepEqual(
    spreadBraceletCharms(charms).map(({ slot }) => slot),
    [0, 4, 7],
  );
});

test("reordering charms moves each charm to the other charm's chain position", () => {
  const charms = [
    { key: "star", slot: 0 },
    { key: "heart", slot: 3 },
    { key: "daisy", slot: 7 },
  ];

  assert.deepEqual(reorderBraceletCharms(charms, 0, 1), [
    { key: "heart", slot: 0 },
    { key: "star", slot: 3 },
    { key: "daisy", slot: 7 },
  ]);
});

test("reordering charms preserves gaps between occupied chain positions", () => {
  const charms = [
    { key: "star", slot: 1 },
    { key: "heart", slot: 6 },
  ];

  assert.deepEqual(reorderBraceletCharms(charms, 1, 0), [
    { key: "heart", slot: 1 },
    { key: "star", slot: 6 },
  ]);
});
