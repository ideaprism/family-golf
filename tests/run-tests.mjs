import assert from "node:assert/strict";

import { computeAbilityFromScore } from "../src/lib/ability.js";

function run(name, fn) {
  try {
    fn();
    console.log("PASS", name);
  } catch (error) {
    console.error("FAIL", name);
    throw error;
  }
}

run("computeAbilityFromScore returns 5 bounded metrics", () => {
  const result = computeAbilityFromScore({
    parTotal: 72,
    scoreTotal: 78,
    eagleCount: 0,
    birdieCount: 3,
    parCount: 9,
    bogey1Count: 4,
    bogey2Count: 2,
    bogey3plusCount: 0
  });

  assert.equal(typeof result.scoreManagement, "number");
  assert.equal(typeof result.stability, "number");
  assert.equal(typeof result.birdieProductivity, "number");
  assert.equal(typeof result.riskControl, "number");
  assert.equal(typeof result.aggressiveness, "number");

  for (const value of Object.values(result)) {
    assert.equal(value >= 0, true);
    assert.equal(value <= 100, true);
  }
});

run("computeAbilityFromScore penalizes triple-bogey heavy rounds", () => {
  const stable = computeAbilityFromScore({
    parTotal: 72,
    scoreTotal: 75,
    eagleCount: 0,
    birdieCount: 2,
    parCount: 11,
    bogey1Count: 5,
    bogey2Count: 0,
    bogey3plusCount: 0
  });

  const volatile = computeAbilityFromScore({
    parTotal: 72,
    scoreTotal: 75,
    eagleCount: 0,
    birdieCount: 2,
    parCount: 5,
    bogey1Count: 6,
    bogey2Count: 4,
    bogey3plusCount: 3
  });

  assert.equal(stable.stability > volatile.stability, true);
  assert.equal(stable.riskControl > volatile.riskControl, true);
});

console.log("All tests passed.");
