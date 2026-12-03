import { FORMATIONS, LEAGUE_RULES } from './data.js';

// Competiciones europeas reales de LaLiga temporada 2026/2027
export const CLUB_EUROPE_2026_27 = {
  BAR: 'UCL',
  RMA: 'UCL',
  ATM: 'UCL',
  VIL: 'UCL',
  BET: 'UCL',
  CEL: 'UEL',
  RSO: 'UEL',
  GET: 'UECL',
};

export function getClubMidweek(club) {
  return CLUB_EUROPE_2026_27[club] || null;
}

/**
 * Calcula la probabilidad efectiva de titularidad descontando riesgo de rotación
 * por partido intersemanal (Champions, Europa League, Conference, Copa) y perfil del entrenador.
 */
export function computePlayerAnalysis(player) {
  const realMidweek = CLUB_EUROPE_2026_27[player.club] ?? player.midweek ?? null;
  const last5 = player.last5Avg ?? player.avg;
  const formDelta = Number((last5 - player.avg).toFixed(2));
  const midweekPenalty = realMidweek ? (player.coachRotation ?? 10) : 0;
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
    realMidweek,
    xPts,
    sellScore,
    sellReasons,
    buyScore,
  };
}

export function analyzeSquad(squad, formationName, maxBidAllowed, marketPlayers, captainId = null) {
  const effectiveCaptainId = captainId ?? squad.captainId ?? null;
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
        .reduce((acc, p) => acc + p.analysis.xPts * (p.id === effectiveCaptainId ? LEAGUE_RULES.captainMultiplier : 1), 0)
        .toFixed(1)
    ),
  };
}

export function rankMarketPlayers(marketPlayers) {
  return [...marketPlayers]
    .map((m) => ({ ...m, analysis: computePlayerAnalysis(m) }))
    .sort((a, b) => b.analysis.buyScore - a.analysis.buyScore);
}

/**
 * Evalúa la rentabilidad de clausurar a cada jugador de los rivales:
 * cruza xPts esperados frente al precio de cláusula y el techo de deuda en Brócolis.
 */
export function rankClauseTargets(rivals, maxBidAllowed, weakestPos) {
  const targets = [];
  for (const rival of rivals || []) {
    for (const p of rival.players || []) {
      const analysis = computePlayerAnalysis(p);
      const clause = p.clausePrice || Math.round((p.value || 1000000) * 1.5);
      const millions = Math.max(1, clause / 1000000);
      const xPtsPerMillion = Number((analysis.xPts / millions).toFixed(2));
      const affordable = clause <= maxBidAllowed;
      const lineBonus = p.pos === weakestPos ? 0.25 : 0;
      const profitabilityScore = Number((xPtsPerMillion + analysis.xPts * 0.15 + lineBonus).toFixed(2));

      targets.push({
        ...p,
        rivalId: rival.id,
        rivalName: rival.name,
        clausePrice: clause,
        affordable,
        xPtsPerMillion,
        profitabilityScore,
        analysis,
      });
    }
  }
  return targets.sort((a, b) => {
    if (a.affordable !== b.affordable) return a.affordable ? -1 : 1;
    return b.profitabilityScore - a.profitabilityScore;
  });
}

/**
 * Detecta qué jugadores propios (excepto el Capitán Leyenda blindado)
 * están al alcance de la caja líquida estimada de algún rival.
 */
export function findClauseThreats(squad, rivals, captainId) {
  const threats = [];
  for (const p of squad || []) {
    if (p.id === captainId) continue;
    const myClause = p.clausePrice || Math.round((p.value || 1000000) * 1.5);
    const buyers = (rivals || [])
      .filter((r) => (r.estimatedCash || 0) >= myClause)
      .sort((a, b) => (b.estimatedCash || 0) - (a.estimatedCash || 0));
    if (buyers.length > 0) {
      threats.push({
        player: p,
        clausePrice: myClause,
        buyers,
      });
    }
  }
  return threats.sort((a, b) => (b.player.avg || 0) - (a.player.avg || 0));
}

/**
 * Calcula cuánto falta para encajar un fichaje en el techo de deuda y qué venta lo cubre.
 */
export function suggestSalesForTarget(squad, targetCost, maxBidAllowed, captainId) {
  const deficit = targetCost - maxBidAllowed;
  if (deficit <= 0) return { deficit: 0, candidates: [] };
  const candidates = (squad || [])
    .filter((p) => p.id !== captainId)
    .map((p) => {
      const analysis = computePlayerAnalysis(p);
      // Al vender un jugador, el saldo sube +value y el 25% de equipo baja -0.25*value -> neto +0.75*value al techo
      const netRoofGain = Math.round((p.value || 0) * (1 - LEAGUE_RULES.debtMultiplier));
      return { ...p, analysis, netRoofGain };
    })
    .sort((a, b) => {
      if (b.analysis.sellScore !== a.analysis.sellScore) return b.analysis.sellScore - a.analysis.sellScore;
      return (a.starter ? 1 : 0) - (b.starter ? 1 : 0) || a.analysis.xPts - b.analysis.xPts;
    });
  const singleCover = candidates.filter((c) => c.netRoofGain >= deficit).slice(0, 2);
  return {
    deficit,
    candidates: singleCover.length > 0 ? singleCover : candidates.slice(0, 2),
  };
}

/**
 * Agente analítico local: responde preguntas sobre cláusulas, ventas, fichajes,
 * rotaciones y deuda usando los datos reales del estado actual de la liga.
 */
export function answerCopilotQuestion(question, { squad, rivals, market, allPlayers, formation, balance, maxBidAllowed, captainId }) {
  const norm = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = norm(question);
  const report = analyzeSquad(squad, formation, maxBidAllowed, market, captainId);
  const clauses = rankClauseTargets(rivals, maxBidAllowed, report.weakestLine.pos);
  const fmtM = (n) => `${(n / 1000000).toFixed(1).replace('.', ',')} M`;

  // 1. Consulta específica sobre un jugador concreto (ej. "¿Qué opinas de Moleiro?" / "Gueye")
  const pool = [...squad, ...market, ...clauses, ...(allPlayers || [])];
  const matchedPlayer = pool.find((p) => {
    const words = norm(p.name).split(/\s+/).filter((w) => w.length >= 4);
    return words.some((w) => q.includes(w));
  });

  if (matchedPlayer && !/clausul|vend|rotaci|fich|saldo|deuda|peligro|robar|blind/.test(q)) {
    const st = computePlayerAnalysis(matchedPlayer);
    const inSquad = squad.some((p) => norm(p.name) === norm(matchedPlayer.name));
    const inRival = clauses.find((c) => norm(c.name) === norm(matchedPlayer.name));
    const trendK = Math.round((matchedPlayer.trend24h || 0) / 1000);
    return [
      `Análisis de ${matchedPlayer.name} (${matchedPlayer.pos} · ${matchedPlayer.club}):`,
      `• Precio Mister: ${fmtM(matchedPlayer.value || 0)} € (${trendK >= 0 ? '+' : ''}${trendK}k/día)`,
      `• Rendimiento: media ${matchedPlayer.avg.toFixed(1).replace('.', ',')} · racha últ. 5: ${st.last5.toFixed(1).replace('.', ',')} · ${st.xPts.toFixed(1).replace('.', ',')} xPts`,
      `• Torneo europeo 26/27: ${st.realMidweek || 'Sin torneo europeo'} · Titularidad efectiva: ${st.effectiveProb}%`,
      matchedPlayer.nextMatch ? `• Próximo partido: ${matchedPlayer.nextMatch}` : '• Próximo partido: pendiente de cruce semanal',
      inSquad
        ? `• Estado: en tu equipo${st.sellReasons.length ? ` (alerta: ${st.sellReasons.join(', ')})` : ' (en orden)'}.`
        : inRival
          ? `• En rival ${inRival.rivalName}: cláusula ${fmtM(inRival.clausePrice)} € (${inRival.affordable ? 'viable' : 'excede tu techo'}).`
          : '• Estado: disponible en catálogo LaLiga.',
    ].join('\n');
  }

  if (/peligro|proteg|blind|me pueden robar|robo/.test(q)) {
    const threats = findClauseThreats(squad, rivals, captainId);
    if (threats.length === 0) {
      return 'Ninguno de tus jugadores no blindados está al alcance de la caja líquida actual de tus rivales.';
    }
    return [
      `Jugadores tuyos a tiro de cláusula hoy (${threats.length}):`,
      ...threats.slice(0, 4).map(
        (t) => `• ${t.player.name} (cláusula est. ${fmtM(t.clausePrice)} €): ${t.buyers.map((b) => `${b.name} (${fmtM(b.estimatedCash)} €)`).join(', ')}`
      ),
    ].join('\n');
  }

  if (/clausul|robar|rival/.test(q)) {
    const viable = clauses.filter((c) => c.affordable);
    if (viable.length === 0) {
      return `Con tu techo actual (${fmtM(maxBidAllowed)} €) no te llega para ninguna cláusula registrada de tus rivales. La más cercana es ${clauses[0] ? `${clauses[0].name} (${fmtM(clauses[0].clausePrice)} € en ${clauses[0].rivalName})` : 'ninguna cargada'}.`;
    }
    const top = viable.slice(0, 3);
    const lines = top.map(
      (c, i) => `${i + 1}. ${c.name} (${c.rivalName}): cláusula ${fmtM(c.clausePrice)} € · ${c.analysis.xPts.toFixed(1).replace('.', ',')} xPts (${c.xPtsPerMillion} xPts/M€)`
    );
    return `Mejores cláusulas viables hoy (techo ${fmtM(maxBidAllowed)} €):\n${lines.join('\n')}`;
  }

  if (/vend|sobra|quitar|baja|lesi/.test(q)) {
    if (report.sellCandidates.length === 0) {
      return 'No tienes ventas urgentes ahora mismo. Tu peor línea es ' + `${report.weakestLine.pos} (${report.weakestLine.avgX.toFixed(1).replace('.', ',')} xPts de media).`;
    }
    return report.sellCandidates
      .map((p) => `• Vender a ${p.name} (+${fmtM(p.value)} €): ${p.analysis.sellReasons.join(', ')}.`)
      .join('\n');
  }

  if (/rotaci|champions|europa|copa|entresemana|duda/.test(q)) {
    const atRisk = squad
      .map((p) => ({ ...p, analysis: computePlayerAnalysis(p) }))
      .filter((p) => p.analysis.realMidweek || p.analysis.effectiveProb < 85)
      .sort((a, b) => a.analysis.effectiveProb - b.analysis.effectiveProb)
      .slice(0, 6);
    if (atRisk.length === 0) return 'Tu plantilla no tiene alertas graves de rotación esta semana.';
    return atRisk
      .map((p) => `• ${p.name} (${p.club}): ${p.analysis.effectiveProb}% titular efectivo${p.analysis.realMidweek ? ` · juega ${p.analysis.realMidweek}` : ''}.`)
      .join('\n');
  }

  if (/fich|comprar|mercado|puja|chollo/.test(q)) {
    if (report.buyCandidates.length === 0) {
      return `Ningún jugador del mercado actual entra en tu techo de puja (${fmtM(maxBidAllowed)} €).`;
    }
    return report.buyCandidates
      .map((m) => `• Fichar a ${m.name} (${m.pos}): puja sugerida ${fmtM(m.suggestedBid)} € · ${m.analysis.xPts.toFixed(1).replace('.', ',')} xPts · ${m.reason}`)
      .join('\n');
  }

  if (/saldo|deuda|dinero|techo/.test(q)) {
    return `Tu saldo es ${balance.toLocaleString('es-ES')} € y tu techo máximo permitido en Brócolis (saldo + 25 % del equipo) es ${fmtM(maxBidAllowed)} €.`;
  }

  // Resumen general inteligente
  const bestClause = clauses.find((c) => c.affordable);
  const bestBuy = report.buyCandidates[0];
  const bestSell = report.sellCandidates[0];
  return [
    `Resumen actual (${report.totalXPts} xPts proyectados, línea más floja: ${report.weakestLine.pos}):`,
    bestSell ? `• Venta prioritaria: ${bestSell.name} (${bestSell.analysis.sellReasons.join(', ')}).` : '• Sin ventas urgentes.',
    bestBuy ? `• Mejor fichaje de mercado: ${bestBuy.name} por ${fmtM(bestBuy.suggestedBid)} €.` : '• Sin fichajes de mercado dentro de tu techo.',
    bestClause ? `• Mejor cláusula viable: ${bestClause.name} (${bestClause.rivalName}) por ${fmtM(bestClause.clausePrice)} €.` : '• Ninguna cláusula rival entra en tu techo actual.',
  ].join('\n');
}
