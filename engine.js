import { FORMATIONS, LEAGUE_RULES } from './data.js';

/**
 * Calcula la probabilidad efectiva de titularidad descontando riesgo de rotación
 * por partido intersemanal (Champions, Europa League, Conference, Copa) y perfil del entrenador.
 */
export function computePlayerAnalysis(player) {
  const last5 = player.last5Avg ?? player.avg;
  const formDelta = Number((last5 - player.avg).toFixed(2));
  const midweekPenalty = player.midweek ? (player.coachRotation ?? 10) : 0;
  const effectiveProb = Math.max(0, Math.min(98, player.startProb - (player.status === 'ok' ? midweekPenalty : 0)));

  const homeMod = player.isHome ? 0.35 : -0.15;
  const diffMod = ((player.fixtureDiff ?? 3) - 3) * -0.45;
  const baseExpected = player.avg * 0.45 + last5 * 0.55 + homeMod + diffMod;
  const xPts = Number(Math.max(0, baseExpected * (effectiveProb / 100)).toFixed(2));

  // Índice de venta: penaliza lesión, mala racha, bajada de valor y baja titularidad
  let sellScore = 0;
  const sellReasons = [];
  if (player.status === 'injured') {
    sellScore += 60;
    sellReasons.push('Lesión activa');
  }
  if (player.trend24h < -50000) {
    sellScore += 25;
    sellReasons.push(`Cae ${Math.round(player.trend24h / 1000)}k/d`);
  }
  if (formDelta <= -0.6) {
    sellScore += 20;
    sellReasons.push(`Mala racha (${last5.toFixed(1).replace('.', ',')} últ. 5)`);
  }
  if (effectiveProb < 65 && player.status !== 'injured') {
    sellScore += 18;
    sellReasons.push(`Riesgo rotación (${effectiveProb}% tit.)`);
  }

  // Índice de compra: combina xPts, buena racha, subida de mercado y titularidad
  const trendBonus = Math.max(-1.5, Math.min(2.0, player.trend24h / 120000));
  const buyScore = Number((xPts * 1.4 + trendBonus + (formDelta > 0 ? formDelta * 0.8 : 0)).toFixed(2));

  return {
    last5,
    formDelta,
    effectiveProb,
    midweekPenalty,
    xPts,
    sellScore,
    sellReasons,
    buyScore,
  };
}

export function analyzeSquad(squad, formationName, maxBidAllowed, marketPlayers) {
  const formation = FORMATIONS[formationName];
  const enriched = squad.map((p) => ({ ...p, analysis: computePlayerAnalysis(p) }));

  // Detectar línea más floja entre titulares actuales
  const lineAvgs = ['DF', 'MC', 'DL'].map((pos) => {
    const starters = enriched.filter((p) => p.starter && p.pos === pos);
    const avgX = starters.length
      ? starters.reduce((acc, p) => acc + p.analysis.xPts, 0) / starters.length
      : 0;
    return { pos, avgX, count: starters.length, needed: formation[pos] };
  });
  lineAvgs.sort((a, b) => a.avgX - b.avgX);
  const weakestLine = lineAvgs[0];

  // Top ventas recomendadas
  const sellCandidates = enriched
    .filter((p) => p.analysis.sellScore >= 20)
    .sort((a, b) => b.analysis.sellScore - a.analysis.sellScore)
    .slice(0, 2);

  // Top fichajes viables que refuerzan el equipo
  const ownedIds = new Set(squad.map((p) => p.id));
  const buyCandidates = marketPlayers
    .filter((m) => !ownedIds.has(m.id) && m.status !== 'injured' && m.suggestedBid <= maxBidAllowed)
    .map((m) => ({ ...m, analysis: computePlayerAnalysis(m) }))
    .sort((a, b) => {
      const aLineBoost = a.pos === weakestLine.pos ? 1.2 : 0;
      const bLineBoost = b.pos === weakestLine.pos ? 1.2 : 0;
      return b.analysis.buyScore + bLineBoost - (a.analysis.buyScore + aLineBoost);
    })
    .slice(0, 2);

  return {
    weakestLine,
    sellCandidates,
    buyCandidates,
    totalXPts: Number(
      enriched
        .filter((p) => p.starter)
        .reduce((acc, p) => acc + p.analysis.xPts * (p.id === squad.captainId ? LEAGUE_RULES.captainMultiplier : 1), 0)
        .toFixed(1)
    ),
  };
}

export function rankMarketPlayers(marketPlayers) {
  return [...marketPlayers]
    .map((m) => ({ ...m, analysis: computePlayerAnalysis(m) }))
    .sort((a, b) => b.analysis.buyScore - a.analysis.buyScore);
}
