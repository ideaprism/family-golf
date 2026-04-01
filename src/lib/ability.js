function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function computeAbilityFromScore(input) {
  const parTotal = safeNumber(input.parTotal);
  const scoreTotal = safeNumber(input.scoreTotal);
  const eagleCount = safeNumber(input.eagleCount);
  const birdieCount = safeNumber(input.birdieCount);
  const parCount = safeNumber(input.parCount);
  const bogey1Count = safeNumber(input.bogey1Count);
  const bogey2Count = safeNumber(input.bogey2Count);
  const bogey3plusCount = safeNumber(input.bogey3plusCount);

  const overPar = Math.max(0, scoreTotal - parTotal);
  const underPar = Math.max(0, parTotal - scoreTotal);

  const scoreManagement = clamp(
    70 + underPar * 2 - overPar * 1.8 - bogey3plusCount * 4,
    0,
    100
  );

  const stability = clamp(
    60 + parCount * 2 - bogey2Count * 5 - bogey3plusCount * 8,
    0,
    100
  );

  const birdieProductivity = clamp(
    20 + birdieCount * 12 + eagleCount * 18 - bogey2Count * 2,
    0,
    100
  );

  const riskControl = clamp(
    75 - bogey2Count * 6 - bogey3plusCount * 10 + parCount * 1.2,
    0,
    100
  );

  const aggressiveness = clamp(
    35 + birdieCount * 7 + eagleCount * 12 - parCount * 1.1,
    0,
    100
  );

  return {
    scoreManagement: Math.round(scoreManagement),
    stability: Math.round(stability),
    birdieProductivity: Math.round(birdieProductivity),
    riskControl: Math.round(riskControl),
    aggressiveness: Math.round(aggressiveness)
  };
}

export function computeAverageAbility(entries) {
  if (!entries.length) {
    return {
      scoreManagement: 0,
      stability: 0,
      birdieProductivity: 0,
      riskControl: 0,
      aggressiveness: 0
    };
  }

  const totals = {
    scoreManagement: 0,
    stability: 0,
    birdieProductivity: 0,
    riskControl: 0,
    aggressiveness: 0
  };

  for (const entry of entries) {
    const ability = computeAbilityFromScore(entry);
    totals.scoreManagement += ability.scoreManagement;
    totals.stability += ability.stability;
    totals.birdieProductivity += ability.birdieProductivity;
    totals.riskControl += ability.riskControl;
    totals.aggressiveness += ability.aggressiveness;
  }

  return {
    scoreManagement: Math.round(totals.scoreManagement / entries.length),
    stability: Math.round(totals.stability / entries.length),
    birdieProductivity: Math.round(totals.birdieProductivity / entries.length),
    riskControl: Math.round(totals.riskControl / entries.length),
    aggressiveness: Math.round(totals.aggressiveness / entries.length)
  };
}
