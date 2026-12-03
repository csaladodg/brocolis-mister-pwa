import { FORMATIONS, INITIAL_STATE, LEAGUE_RULES, MARKET_PLAYERS, NEWS_FEED, PLAYER_CATALOG, RIVALS } from './data.js';
import { analyzeSquad, answerCopilotQuestion, computePlayerAnalysis, getClubMidweek, rankClauseTargets, rankMarketPlayers } from './engine.js';

const STORAGE_KEY = 'brocolis_mister_state_v1';

let state = loadState();
let onlyDoubts = false;
let currentNewsFilter = 'relevant';
let activeSlot = null; // { pos, playerId | null, emptyIndex }
let activeSheetTab = 'bench';
let simulatedSwaps = {}; // { [slotKey]: marketPlayer }
let liveCatalog = [];
let liveNews = [];
let activeRivalId = null;

function normalizeText(str = '') {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findMatchingLivePlayer(player, liveList) {
  const targetName = normalizeText(player.name);
  const lastWord = targetName.split(/\s+/).pop();
  return liveList.find((lp) => {
    const lpNorm = normalizeText(lp.name);
    if (lpNorm === targetName) return true;
    if (player.club && lp.club === player.club && lastWord && lastWord.length >= 4 && lpNorm.includes(lastWord)) {
      return true;
    }
    return false;
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const defaultsById = new Map(INITIAL_STATE.squad.map((p) => [p.id, p]));
      parsed.squad = (parsed.squad || []).map((p) => {
        const merged = { ...(defaultsById.get(p.id) || {}), ...p };
        merged.midweek = getClubMidweek(merged.club);
        return merged;
      });
      if (Array.isArray(parsed.rivals)) {
        parsed.rivals = parsed.rivals.map((r) => ({
          ...r,
          players: (r.players || []).map((p) => ({ ...p, midweek: getClubMidweek(p.club) })),
        }));
      }
      return parsed;
    }
  } catch {
    // Fallback al estado inicial
  }
  return structuredClone(INITIAL_STATE);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignorar si el almacenamiento está restringido
  }
}

function formatEur(num) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(num);
}

function formatShortM(num) {
  const m = num / 1000000;
  return `${m.toFixed(1).replace('.', ',')} M`;
}

function formatAvg(num) {
  return num.toFixed(1).replace('.', ',');
}

function renderPlayerAvatar(player, sizeClass = '') {
  const fallbackHtml = `
    <span class="avatar-fallback">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    </span>
  `;

  if (player.photo) {
    return `
      <div class="node-avatar ${sizeClass}">
        <img src="${player.photo}" alt="" loading="lazy" onerror="this.remove();this.parentElement.insertAdjacentHTML('beforeend', this.dataset.fallback)" data-fallback='${fallbackHtml.replace(/'/g, '&#39;').replace(/\n/g, '')}' />
      </div>
    `;
  }

  return `<div class="node-avatar ${sizeClass}">${fallbackHtml}</div>`;
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 2600);
}

function getTeamValue() {
  return state.squad.reduce((acc, p) => acc + p.value, 0);
}

function getMaxBidAllowed() {
  const teamVal = getTeamValue();
  return state.balance + Math.round(teamVal * LEAGUE_RULES.debtMultiplier);
}

function renderHeader() {
  const balEl = document.getElementById('header-balance');
  balEl.textContent = `€ ${formatEur(state.balance)}`;
  balEl.classList.toggle('negative', state.balance < 0);

  document.getElementById('header-max-bid').textContent = `€ ${formatShortM(getMaxBidAllowed())}`;
  document.getElementById('freshness-label').textContent = state.lastUpdated;
}

function getEffectiveStartersByPos() {
  const formation = FORMATIONS[state.formation];
  const starters = state.squad.filter((p) => p.starter);
  const rows = { DL: [], MC: [], DF: [], PT: [] };

  ['PT', 'DF', 'MC', 'DL'].forEach((pos) => {
    const count = formation[pos];
    const ofPos = starters.filter((p) => p.pos === pos);
    for (let i = 0; i < count; i++) {
      const slotKey = `${pos}_${i}`;
      if (simulatedSwaps[slotKey]) {
        rows[pos].push({ player: simulatedSwaps[slotKey], simulated: true, slotKey });
      } else if (ofPos[i]) {
        rows[pos].push({ player: ofPos[i], simulated: false, slotKey });
      } else {
        rows[pos].push({ player: null, simulated: false, slotKey });
      }
    }
  });
  return rows;
}

function renderPitch() {
  const rows = getEffectiveStartersByPos();
  const grid = document.getElementById('pitch-grid');
  grid.innerHTML = '';

  const allShown = [];
  let doubtCount = 0;

  ['DL', 'MC', 'DF', 'PT'].forEach((pos) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'pitch-row';

    rows[pos].forEach(({ player, simulated, slotKey }) => {
      if (!player) {
        const emptyBtn = document.createElement('button');
        emptyBtn.type = 'button';
        emptyBtn.className = 'player-node is-empty';
        emptyBtn.setAttribute('aria-label', `Añadir titular en ${pos}`);
        emptyBtn.innerHTML = `
          <span class="empty-plus">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M12 5v14M5 12h14"/>
            </svg>
          </span>
          <span class="node-name">${pos} libre</span>
        `;
        emptyBtn.addEventListener('click', () => openSlotSheet(pos, null, slotKey));
        rowEl.appendChild(emptyBtn);
        return;
      }

      allShown.push(player);
      const isDoubt = player.startProb < 85 || player.status !== 'ok';
      if (isDoubt) doubtCount++;

      const probClass = player.startProb >= 85 ? 'prob-high' : player.startProb >= 50 ? 'prob-mid' : 'prob-low';
      const isCaptain = state.captainId === player.id;

      const node = document.createElement('button');
      node.type = 'button';
      node.className = `player-node${onlyDoubts && !isDoubt ? ' dimmed' : ''}${simulated ? ' is-simulated' : ''}`;
      node.innerHTML = `
        ${isCaptain ? `<span class="captain-tag">C x${LEAGUE_RULES.captainMultiplier}</span>` : ''}
        <div class="node-top">
          <span class="club-tag">${player.club}</span>
          <span class="prob-badge ${probClass}">${player.startProb}%</span>
        </div>
        ${renderPlayerAvatar(player)}
        <div class="node-name">${player.name}</div>
        <div class="node-score">${formatAvg(player.avg)}</div>
        ${player.status === 'injured' ? '<span class="node-alert-icon alert-injured" title="Lesionado">+</span>' : ''}
        ${player.status !== 'injured' && player.cards >= 4 ? '<span class="node-alert-icon alert-cards" title="Apercibido">4</span>' : ''}
      `;
      node.addEventListener('click', () => openSlotSheet(pos, player.id, slotKey, simulated));
      rowEl.appendChild(node);
    });

    grid.appendChild(rowEl);
  });

  // Calcular medias y riesgo de suplencias
  const calcAvg = (list) => (list.length ? list.reduce((a, p) => a + p.avg, 0) / list.length : 0);
  const dfList = rows.DF.map((r) => r.player).filter(Boolean);
  const mcList = rows.MC.map((r) => r.player).filter(Boolean);
  const dlList = rows.DL.map((r) => r.player).filter(Boolean);

  document.getElementById('pitch-avg-total').textContent = formatAvg(calcAvg(allShown));
  document.getElementById('pitch-avg-df').textContent = formatAvg(calcAvg(dfList));
  document.getElementById('pitch-avg-mc').textContent = formatAvg(calcAvg(mcList));
  document.getElementById('pitch-avg-dl').textContent = formatAvg(calcAvg(dlList));

  const risk = allShown.reduce((acc, p) => acc + (100 - p.startProb) / 100, 0);
  document.getElementById('pitch-risk').textContent = `Riesgo suplencias: ${risk.toFixed(2)} jug.`;
  document.getElementById('doubt-count-badge').textContent = `${doubtCount} ${doubtCount === 1 ? 'duda' : 'dudas'}`;
  document.getElementById('formation-select').value = state.formation;

  const simCount = Object.keys(simulatedSwaps).length;
  const simBanner = document.getElementById('sim-banner');
  simBanner.classList.toggle('hidden', simCount === 0);
  if (simCount > 0) {
    document.getElementById('sim-banner-text').textContent = `Simulando ${simCount} ${simCount === 1 ? 'fichaje' : 'fichajes'} en tu 11`;
  }
}

function renderBench() {
  const bench = state.squad.filter((p) => !p.starter);
  document.getElementById('bench-count').textContent = bench.length;
  document.getElementById('squad-total').textContent = state.squad.length;

  const list = document.getElementById('bench-list');
  list.innerHTML = '';

  bench.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'player-row';
    const probClass = p.startProb >= 85 ? 'trend-up' : p.startProb >= 50 ? '' : 'trend-down';
    row.innerHTML = `
      <div class="row-left">
        ${renderPlayerAvatar(p, 'sm')}
        <div class="row-info">
          <div class="row-name">${p.name} · ${p.pos} · ${p.club}</div>
          <div class="row-meta">
            <span class="${probClass}">${p.startProb}% titular</span> · Media ${formatAvg(p.avg)} · ${formatShortM(p.value)}
          </div>
        </div>
      </div>
      <div class="row-right">
        <button type="button" class="btn-small danger" data-remove-bench="${p.id}" aria-label="Eliminar a ${p.name}">Eliminar</button>
        <button type="button" class="btn-small primary" data-put-starter="${p.id}">Al 11</button>
      </div>
    `;
    row.querySelector('[data-remove-bench]').addEventListener('click', () => removePlayerFromSquad(p.id));
    row.querySelector('[data-put-starter]').addEventListener('click', () => promoteBenchPlayer(p.id));
    list.appendChild(row);
  });
}

function removePlayerFromSquad(playerId) {
  const idx = state.squad.findIndex((p) => p.id === playerId);
  if (idx === -1) return;
  const removed = state.squad[idx];
  state.squad.splice(idx, 1);
  if (state.captainId === playerId) {
    const nextStarter = state.squad.find((p) => p.starter) || state.squad[0];
    state.captainId = nextStarter ? nextStarter.id : null;
  }
  saveState();
  renderAll();
  showToast(`${removed.name} eliminado de tu equipo`);
}

function promoteBenchPlayer(playerId) {
  const player = state.squad.find((p) => p.id === playerId);
  if (!player) return;

  const formation = FORMATIONS[state.formation];
  const currentInPos = state.squad.filter((p) => p.starter && p.pos === player.pos);

  if (currentInPos.length < formation[player.pos]) {
    player.starter = true;
    saveState();
    renderAll();
    showToast(`${player.name} entra al 11 titular`);
    return;
  }

  // Si la posición está llena, abrir el cajón sobre el primer titular de esa posición para elegir a quién sustituye
  const target = currentInPos[0];
  openSlotSheet(player.pos, target.id, `${player.pos}_0`);
}

function openSlotSheet(pos, playerId, slotKey, isSimulated = false) {
  activeSlot = { pos, playerId, slotKey, isSimulated };
  const player = playerId
    ? state.squad.find((p) => p.id === playerId) || simulatedSwaps[slotKey]
    : null;

  document.getElementById('sheet-title').textContent = player ? player.name : `Hueco libre (${pos})`;
  document.getElementById('sheet-subtitle').textContent = player
    ? `${player.pos} · ${player.club} · ${player.startProb}% titular · Media ${formatAvg(player.avg)}`
    : `Selecciona un jugador de tu banquillo o simula un fichaje para ${pos}`;

  const topActions = document.getElementById('sheet-actions-top');
  topActions.innerHTML = '';

  if (player) {
    const stats = computePlayerAnalysis(player);
    const formLabel = stats.formDelta >= 0.4 ? 'Buena racha' : stats.formDelta <= -0.4 ? 'Mala racha' : 'Estable';
    const midweekLabel = stats.realMidweek ? `${stats.realMidweek} (-${stats.midweekPenalty}% rot.)` : 'Sin torneo';
    const strip = document.createElement('div');
    strip.className = 'stat-strip';
    strip.innerHTML = `
      <div class="stat-item"><span>Racha últ. 5</span><strong>${formatAvg(stats.last5)} (${formLabel})</strong></div>
      <div class="stat-item"><span>Próximo partido</span><strong>${player.nextMatch || 'Por confirmar'}</strong></div>
      <div class="stat-item"><span>Carga intersemanal</span><strong>${midweekLabel}</strong></div>
      <div class="stat-item"><span>Puntos esperados</span><strong class="trend-up">${formatAvg(stats.xPts)} xPts</strong></div>
    `;
    topActions.appendChild(strip);
  }

  if (player && !isSimulated) {
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-small';
    removeBtn.textContent = 'Quitar del 11';
    removeBtn.addEventListener('click', () => {
      player.starter = false;
      closeSheet();
      saveState();
      renderAll();
      showToast(`${player.name} pasa al banquillo`);
    });
    topActions.appendChild(removeBtn);

    if (state.captainId !== player.id) {
      const capBtn = document.createElement('button');
      capBtn.type = 'button';
      capBtn.className = 'btn-small primary';
      capBtn.textContent = `Hacer Capitán (x${LEAGUE_RULES.captainMultiplier})`;
      capBtn.addEventListener('click', () => {
        state.captainId = player.id;
        closeSheet();
        saveState();
        renderAll();
        showToast(`${player.name} asignado como Capitán`);
      });
      topActions.appendChild(capBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-small danger';
    delBtn.textContent = 'Eliminar del equipo';
    delBtn.addEventListener('click', () => {
      closeSheet();
      removePlayerFromSquad(player.id);
    });
    topActions.appendChild(delBtn);
  } else if (isSimulated) {
    const clearOneBtn = document.createElement('button');
    clearOneBtn.type = 'button';
    clearOneBtn.className = 'btn-small';
    clearOneBtn.textContent = 'Quitar simulación';
    clearOneBtn.addEventListener('click', () => {
      delete simulatedSwaps[slotKey];
      closeSheet();
      renderAll();
    });
    topActions.appendChild(clearOneBtn);
  }

  renderSheetBody();
  document.getElementById('sheet-backdrop').classList.remove('hidden');
  document.getElementById('player-sheet').classList.remove('hidden');
}

function closeSheet() {
  activeSlot = null;
  document.getElementById('sheet-backdrop').classList.add('hidden');
  document.getElementById('player-sheet').classList.add('hidden');
}

function renderSheetBody() {
  if (!activeSlot) return;
  const body = document.getElementById('sheet-body');
  body.innerHTML = '';

  if (activeSheetTab === 'bench') {
    const candidates = state.squad
      .filter((p) => !p.starter && p.pos === activeSlot.pos)
      .sort((a, b) => b.startProb * b.avg - a.startProb * a.avg);

    if (candidates.length === 0) {
      body.innerHTML = `<p class="muted-copy">No tienes suplentes disponibles en ${activeSlot.pos}. Prueba a simular un fichaje en la pestaña "Simular mercado".</p>`;
      return;
    }

    candidates.forEach((cand) => {
      const row = document.createElement('div');
      row.className = 'player-row';
      row.innerHTML = `
        <div class="row-left">
          <span class="pos-badge">${cand.pos}</span>
          <div class="row-info">
            <div class="row-name">${cand.name} · ${cand.club}</div>
            <div class="row-meta">${cand.startProb}% titular · Media ${formatAvg(cand.avg)}</div>
          </div>
        </div>
        <button type="button" class="btn-small primary">Elegir</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (activeSlot.playerId) {
          const old = state.squad.find((p) => p.id === activeSlot.playerId);
          if (old) old.starter = false;
        }
        delete simulatedSwaps[activeSlot.slotKey];
        cand.starter = true;
        closeSheet();
        saveState();
        renderAll();
        showToast(`${cand.name} entra en el 11`);
      });
      body.appendChild(row);
    });
  } else {
    const marketCands = MARKET_PLAYERS.filter((m) => m.pos === activeSlot.pos && m.status !== 'injured');
    marketCands.forEach((mkt) => {
      const fitsBudget = mkt.suggestedBid <= getMaxBidAllowed();
      const row = document.createElement('div');
      row.className = 'player-row';
      row.innerHTML = `
        <div class="row-left">
          <span class="pos-badge">${mkt.pos}</span>
          <div class="row-info">
            <div class="row-name">${mkt.name} · ${mkt.club}</div>
            <div class="row-meta">
              Puja ${formatShortM(mkt.suggestedBid)} · ${fitsBudget ? 'Entra en techo' : 'Supera deuda máx.'}
            </div>
          </div>
        </div>
        <button type="button" class="btn-small primary">Simular</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        simulatedSwaps[activeSlot.slotKey] = mkt;
        closeSheet();
        renderAll();
        showToast(`Simulando a ${mkt.name} en tu 11`);
      });
      body.appendChild(row);
    });
  }
}

function autoSelectLineup() {
  const formation = FORMATIONS[state.formation];
  simulatedSwaps = {};
  state.squad.forEach((p) => {
    p.starter = false;
  });

  // Respetar siempre al Capitán Leyenda como titular fijo en su posición
  const captain = state.squad.find((p) => p.id === state.captainId);
  if (captain && formation[captain.pos] > 0) {
    captain.starter = true;
  }

  ['PT', 'DF', 'MC', 'DL'].forEach((pos) => {
    const alreadyInPos = state.squad.filter((p) => p.starter && p.pos === pos).length;
    const needed = Math.max(0, formation[pos] - alreadyInPos);
    const sorted = state.squad
      .filter((p) => p.pos === pos && !p.starter)
      .sort((a, b) => computePlayerAnalysis(b).xPts - computePlayerAnalysis(a).xPts);
    sorted.slice(0, needed).forEach((p) => {
      p.starter = true;
    });
  });

  saveState();
  renderAll();
  showToast('11 optimizado por xPts, racha y rotación intersemanal');
}

function getActiveMarket() {
  if (Array.isArray(state.customMarket)) {
    return state.customMarket;
  }
  return MARKET_PLAYERS;
}

function mergeUniquePlayers(existingList, incomingList) {
  const byKey = new Map();
  for (const p of existingList || []) {
    byKey.set(`${normalizeText(p.name)}_${p.club || ''}`, p);
  }
  let added = 0;
  for (const p of incomingList || []) {
    const key = `${normalizeText(p.name)}_${p.club || ''}`;
    if (!byKey.has(key)) {
      byKey.set(key, p);
      added++;
    }
  }
  return { merged: Array.from(byKey.values()), added };
}

function renderMarket() {
  const list = document.getElementById('market-list');
  list.innerHTML = '';
  const maxBid = getMaxBidAllowed();
  const activeMarket = getActiveMarket();

  const isCustom = Array.isArray(state.customMarket);
  const clearBtn = document.getElementById('btn-clear-market');
  if (clearBtn) clearBtn.classList.toggle('hidden', !isCustom);
  const countLabel = document.getElementById('market-count-label');
  if (countLabel) {
    countLabel.textContent = isCustom
      ? `${activeMarket.length} jugadores cargados · Sube más capturas`
      : 'Ejemplo · Sube capturas para tu mercado';
  }

  if (activeMarket.length === 0) {
    list.innerHTML = '<p class="muted-copy">Mercado vacío. Pulsa "Subir capturas" para ir añadiendo jugadores de tus pantallazos.</p>';
    return;
  }

  rankMarketPlayers(activeMarket).forEach((m) => {
    const card = document.createElement('div');
    card.className = 'market-row';
    const trendSign = m.trend24h >= 0 ? '+' : '';
    const trendClass = m.trend24h >= 0 ? 'trend-up' : 'trend-down';
    const alreadyOwned = state.squad.some((p) => p.id === m.id);
    const canAfford = m.suggestedBid <= maxBid && m.status !== 'injured';

    card.innerHTML = `
      <div class="market-top">
        <div class="row-left">
          <span class="pos-badge">${m.pos}</span>
          <div class="row-info">
            <div class="row-name">${m.name} · ${m.club}</div>
            <div class="row-meta">Valor ${formatShortM(m.value)} · Media ${formatAvg(m.avg)}</div>
          </div>
        </div>
        <div class="row-right">
          <span class="prob-badge ${m.startProb >= 85 ? 'prob-high' : m.startProb >= 50 ? 'prob-mid' : 'prob-low'}">${m.startProb}%</span>
          <button type="button" class="btn-small danger" data-remove-mkt="${m.id}" aria-label="Quitar ${m.name}">×</button>
        </div>
      </div>
      <div class="market-metrics">
        <div class="metric-box">
          <span class="metric-label">Tendencia 24h</span>
          <span class="metric-val ${trendClass}">${trendSign}${formatEur(Math.round(m.trend24h / 1000))}k/d</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Puja sugerida</span>
          <span class="metric-val">${m.suggestedBid ? formatShortM(m.suggestedBid) : 'No pujar'}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Encaje Brócolis</span>
          <span class="metric-val ${alreadyOwned ? 'trend-up' : canAfford ? 'trend-up' : 'trend-down'}">${alreadyOwned ? 'En tu equipo' : m.status === 'injured' ? 'Lesión' : canAfford ? 'Viable' : 'Excede deuda'}</span>
        </div>
      </div>
      <p class="market-reason">${m.reason}</p>
      ${
        m.status !== 'injured'
          ? `<div class="market-actions">
              <button type="button" class="btn-small" data-sim="${m.id}">Probar en mi 11</button>
              ${
                alreadyOwned
                  ? '<button type="button" class="btn-small" disabled>En tu plantilla</button>'
                  : `<button type="button" class="btn-small primary" data-buy="${m.id}">Fichar (${formatShortM(m.suggestedBid)})</button>`
              }
            </div>`
          : ''
      }
    `;

    const simBtn = card.querySelector('[data-sim]');
    if (simBtn) {
      simBtn.addEventListener('click', () => {
        simulatedSwaps[`${m.pos}_0`] = m;
        switchView('equipo');
        renderAll();
        showToast(`${m.name} añadido en simulación`);
      });
    }

    const buyBtn = card.querySelector('[data-buy]');
    if (buyBtn) {
      buyBtn.addEventListener('click', () => buyMarketPlayer(m));
    }

    const delMktBtn = card.querySelector('[data-remove-mkt]');
    if (delMktBtn) {
      delMktBtn.addEventListener('click', () => {
        const base = Array.isArray(state.customMarket) ? state.customMarket : [...MARKET_PLAYERS];
        state.customMarket = base.filter((x) => x.id !== m.id);
        saveState();
        renderAll();
        showToast(`${m.name} quitado del mercado`);
      });
    }

    list.appendChild(card);
  });
}

function buyMarketPlayer(m) {
  if (state.squad.length >= LEAGUE_RULES.maxSquad) {
    showToast(`Límite de ${LEAGUE_RULES.maxSquad} jugadores alcanzado en Brócolis`);
    return;
  }
  if (state.squad.some((p) => p.id === m.id)) {
    showToast(`${m.name} ya está en tu plantilla`);
    return;
  }

  state.balance -= m.suggestedBid;
  state.squad.push({
    id: m.id,
    name: m.name,
    pos: m.pos,
    club: m.club,
    avg: m.avg,
    startProb: m.startProb,
    value: m.value,
    trend24h: m.trend24h,
    status: m.status,
    cards: 0,
    form: 'up',
    starter: false,
  });
  saveState();
  renderAll();
  showToast(`Fichado ${m.name.replace(/\.$/, '')}. Saldo actualizado.`);
}

function renderNews() {
  const list = document.getElementById('news-list');
  list.innerHTML = '';
  const squadNames = new Set(state.squad.map((p) => normalizeText(p.name).split(/\s+/).pop()));
  const baseFeed = liveNews.length > 0 ? liveNews : NEWS_FEED;
  const merged = baseFeed.map((n) => {
    const titleNorm = normalizeText(`${n.title} ${n.impact || ''}`);
    const hitsSquad = Array.from(squadNames).some((w) => w.length >= 4 && titleNorm.includes(w));
    return { ...n, relevant: n.relevant || hitsSquad };
  });
  const items = currentNewsFilter === 'relevant' ? merged.filter((n) => n.relevant) : merged;

  if (items.length === 0) {
    list.innerHTML = '<p class="muted-copy">Ninguna noticia reciente afecta directamente a tu plantilla actual. Pulsa "Toda LaLiga" para ver el parte completo.</p>';
    return;
  }

  items.forEach((n) => {
    const card = document.createElement('article');
    card.className = 'news-card';
    card.innerHTML = `
      <div class="news-meta">
        <span class="news-tag ${n.tag === 'LALIGA' ? 'info' : ''}">${n.club} · ${n.tag}</span>
        <span class="hint-text">${n.time}</span>
      </div>
      <h3 class="news-title">${n.title}</h3>
      <p class="news-impact">${n.impact}</p>
    `;
    list.appendChild(card);
  });
}

function getRivalsList() {
  if (!Array.isArray(state.rivals) || state.rivals.length === 0) {
    state.rivals = structuredClone(RIVALS);
  }
  return state.rivals;
}

function renderRivals() {
  const master = document.getElementById('rivals-master');
  const detail = document.getElementById('rival-detail');
  const rivals = getRivalsList();

  if (activeRivalId) {
    const rival = rivals.find((r) => r.id === activeRivalId);
    if (rival) {
      master.classList.add('hidden');
      detail.classList.remove('hidden');
      renderRivalDetail(rival);
      return;
    }
    activeRivalId = null;
  }

  master.classList.remove('hidden');
  detail.classList.add('hidden');

  const list = document.getElementById('rivals-list');
  list.innerHTML = '';

  rivals.forEach((r, idx) => {
    const row = document.createElement('div');
    row.className = 'rival-item';
    const playerCount = (r.players || []).length;
    row.innerHTML = `
      <button type="button" class="row-left" data-open-rival="${r.id}" style="flex:1; text-align:left;">
        <span class="rival-rank">${idx + 1}</span>
        <div class="row-info">
          <div class="row-name">${r.name}</div>
          <div class="row-meta">${playerCount} jug. · Caja € ${formatShortM(r.estimatedCash || 0)}</div>
        </div>
      </button>
      <div class="row-right">
        <button type="button" class="btn-small" data-edit-rival="${r.id}" aria-label="Editar ${r.name}">Editar</button>
        <button type="button" class="btn-small danger" data-del-rival="${r.id}" aria-label="Eliminar ${r.name}">×</button>
      </div>
    `;
    row.querySelector('[data-open-rival]').addEventListener('click', () => {
      activeRivalId = r.id;
      renderRivals();
    });
    row.querySelector('[data-edit-rival]').addEventListener('click', () => openRivalDialog(r));
    row.querySelector('[data-del-rival]').addEventListener('click', () => {
      state.rivals = getRivalsList().filter((x) => x.id !== r.id);
      if (activeRivalId === r.id) activeRivalId = null;
      saveState();
      renderRivals();
      showToast(`Rival ${r.name} eliminado`);
    });
    list.appendChild(row);
  });
}

function renderRivalDetail(rival) {
  document.getElementById('rival-detail-name').textContent = rival.name;
  document.getElementById('rival-detail-meta').textContent = `Caja est. € ${formatShortM(rival.estimatedCash || 0)} · ${(rival.players || []).length} jugadores`;

  const list = document.getElementById('rival-players-list');
  list.innerHTML = '';
  const maxBid = getMaxBidAllowed();
  const report = analyzeSquad(state.squad, state.formation, maxBid, getActiveMarket());
  const ranked = rankClauseTargets([rival], maxBid, report.weakestLine.pos);

  if (ranked.length === 0) {
    list.innerHTML = '<p class="muted-copy">Sin jugadores cargados aún. Sube una captura de su equipo o añádelos arriba.</p>';
    return;
  }

  ranked.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'player-row';
    const matchLive = findMatchingLivePlayer(p, getAllSearchablePlayers());
    const avatarPlayer = matchLive ? { ...p, photo: matchLive.photo || p.photo } : p;

    row.innerHTML = `
      <div class="row-left">
        ${renderPlayerAvatar(avatarPlayer, 'sm')}
        <div class="row-info">
          <div class="row-name">${p.name} · ${p.pos} · ${p.club}</div>
          <div class="row-meta">
            Cláusula <strong class="${p.affordable ? 'trend-up' : 'trend-down'}">${formatShortM(p.clausePrice)}</strong> · ${formatAvg(p.analysis.xPts)} xPts (${p.xPtsPerMillion}/M€)
          </div>
        </div>
      </div>
      <div class="row-right">
        <button type="button" class="btn-small primary" data-sim-clause="${p.id}">Simular</button>
        <button type="button" class="btn-small danger" data-del-rp="${p.id}" aria-label="Quitar ${p.name}">×</button>
      </div>
    `;

    row.querySelector('[data-sim-clause]').addEventListener('click', () => {
      simulatedSwaps[`${p.pos}_0`] = { ...avatarPlayer, suggestedBid: p.clausePrice };
      switchView('equipo');
      renderAll();
      showToast(`Simulando clausulazo de ${p.name} (${formatShortM(p.clausePrice)})`);
    });

    row.querySelector('[data-del-rp]').addEventListener('click', () => {
      rival.players = (rival.players || []).filter((x) => x.id !== p.id);
      saveState();
      renderRivals();
    });

    list.appendChild(row);
  });
}

function switchView(viewName) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderSquadAnalysis() {
  const card = document.getElementById('squad-analysis');
  if (!card) return;
  const activeMarket = getActiveMarket();
  const report = analyzeSquad(state.squad, state.formation, getMaxBidAllowed(), activeMarket);

  const sellsHtml = report.sellCandidates.length
    ? report.sellCandidates
        .map(
          (p) => `
          <div class="analysis-row">
            <div>
              <strong>Vender: ${p.name}</strong>
              <div class="row-meta">${p.analysis.sellReasons.join(' · ')}</div>
            </div>
            <button type="button" class="btn-small" data-sell-id="${p.id}">+${formatShortM(p.value)}</button>
          </div>`
        )
        .join('')
    : '<div class="analysis-row"><span>Sin ventas urgentes en tu plantilla.</span></div>';

  const buysHtml = report.buyCandidates.length
    ? report.buyCandidates
        .map(
          (m) => `
          <div class="analysis-row">
            <div>
              <strong>Fichar: ${m.name} (${m.pos})</strong>
              <div class="row-meta">${formatAvg(m.analysis.xPts)} xPts · ${m.nextMatch} · Puja ${formatShortM(m.suggestedBid)}</div>
            </div>
            <button type="button" class="btn-small primary" data-sim-rec="${m.id}">Simular</button>
          </div>`
        )
        .join('')
    : '<div class="analysis-row"><span>Ningún chollo viable entra en tu techo actual.</span></div>';

  card.innerHTML = `
    <h2>Diagnóstico estadístico del equipo</h2>
    <div class="analysis-row">
      <span>Línea más floja: <strong>${report.weakestLine.pos} (${formatAvg(report.weakestLine.avgX)} xPts)</strong></span>
      <span class="trend-up"><strong>${formatAvg(report.totalXPts)} xPts</strong> totales</span>
    </div>
    ${sellsHtml}
    ${buysHtml}
  `;

  card.querySelectorAll('[data-sell-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = state.squad.findIndex((p) => p.id === btn.dataset.sellId);
      if (idx === -1) return;
      const sold = state.squad[idx];
      state.balance += sold.value;
      state.squad.splice(idx, 1);
      saveState();
      renderAll();
      showToast(`Vendido ${sold.name} (+${formatShortM(sold.value)})`);
    });
  });

  card.querySelectorAll('[data-sim-rec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = getActiveMarket().find((x) => x.id === btn.dataset.simRec);
      if (!m) return;
      simulatedSwaps[`${m.pos}_0`] = m;
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`Simulando a ${m.name} en tu 11`);
    });
  });
}

function renderAll() {
  renderHeader();
  renderPitch();
  renderBench();
  renderSquadAnalysis();
  renderMarket();
  renderNews();
  renderRivals();
}

// Eventos
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.getElementById('formation-select').addEventListener('change', (e) => {
  const newForm = e.target.value;
  state.formation = newForm;
  const limits = FORMATIONS[newForm];
  simulatedSwaps = {};

  ['PT', 'DF', 'MC', 'DL'].forEach((pos) => {
    const current = state.squad.filter((p) => p.starter && p.pos === pos);
    if (current.length > limits[pos]) {
      current.slice(limits[pos]).forEach((p) => {
        p.starter = false;
      });
    }
  });

  saveState();
  renderAll();
});

document.getElementById('btn-auto-lineup').addEventListener('click', autoSelectLineup);

document.getElementById('btn-only-doubts').addEventListener('click', (e) => {
  onlyDoubts = !onlyDoubts;
  e.currentTarget.classList.toggle('active', onlyDoubts);
  renderPitch();
});

document.getElementById('btn-clear-sim').addEventListener('click', () => {
  simulatedSwaps = {};
  renderAll();
  showToast('Simulación limpiada');
});

document.getElementById('btn-close-sheet').addEventListener('click', closeSheet);
document.getElementById('sheet-backdrop').addEventListener('click', closeSheet);

document.querySelectorAll('.sheet-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    activeSheetTab = tab.dataset.sheetTab;
    document.querySelectorAll('.sheet-tab').forEach((t) => t.classList.toggle('active', t === tab));
    renderSheetBody();
  });
});

document.querySelectorAll('[data-news-filter]').forEach((chip) => {
  chip.addEventListener('click', () => {
    currentNewsFilter = chip.dataset.newsFilter;
    document.querySelectorAll('[data-news-filter]').forEach((c) => c.classList.toggle('active', c === chip));
    renderNews();
  });
});

// Editar saldo
const balanceDialog = document.getElementById('balance-dialog');
document.getElementById('btn-edit-balance').addEventListener('click', () => {
  document.getElementById('balance-input').value = state.balance;
  balanceDialog.showModal();
});
document.getElementById('btn-cancel-balance').addEventListener('click', () => balanceDialog.close());
document.getElementById('balance-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const val = Number(document.getElementById('balance-input').value);
  if (!Number.isNaN(val)) {
    state.balance = val;
    saveState();
    renderAll();
    showToast('Saldo actualizado');
  }
  balanceDialog.close();
});

// Buscador de jugadores de LaLiga
function getAllSearchablePlayers() {
  const byId = new Map();
  [...state.squad, ...MARKET_PLAYERS, ...PLAYER_CATALOG, ...liveCatalog].forEach((p) => {
    const key = `${normalizeText(p.name)}_${p.club}`;
    if (!byId.has(key)) byId.set(key, p);
  });
  return Array.from(byId.values());
}

function renderSearchResults(query) {
  const container = document.getElementById('search-results');
  const q = query.trim().toLowerCase();
  if (!q) {
    container.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  const matches = getAllSearchablePlayers()
    .filter((p) => p.name.toLowerCase().includes(q) || p.club.toLowerCase().includes(q) || p.pos.toLowerCase() === q)
    .slice(0, 8);

  container.classList.remove('hidden');
  container.innerHTML = '';

  if (matches.length === 0) {
    container.innerHTML = '<p class="muted-copy">Sin coincidencias en el catálogo actual.</p>';
    return;
  }

  matches.forEach((p) => {
    const inSquad = state.squad.some((s) => s.id === p.id);
    const row = document.createElement('div');
    row.className = 'player-row';
    row.innerHTML = `
      <div class="row-left">
        ${renderPlayerAvatar(p, 'sm')}
        <div class="row-info">
          <div class="row-name">${p.name} · ${p.pos} · ${p.club}</div>
          <div class="row-meta">${p.startProb}% titular · Media ${formatAvg(p.avg)} · ${formatShortM(p.value)}</div>
        </div>
      </div>
      <div class="row-right">
        <button type="button" class="btn-small" data-sim-search="${p.id}">Simular</button>
        ${
          inSquad
            ? '<button type="button" class="btn-small" disabled>En equipo</button>'
            : `<button type="button" class="btn-small primary" data-add-search="${p.id}">+ Añadir</button>`
        }
      </div>
    `;

    row.querySelector('[data-sim-search]').addEventListener('click', () => {
      simulatedSwaps[`${p.pos}_0`] = p;
      switchView('equipo');
      renderAll();
      showToast(`Simulando a ${p.name} en tu 11`);
    });

    const addBtn = row.querySelector('[data-add-search]');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (state.squad.length >= LEAGUE_RULES.maxSquad) {
          showToast(`Límite de ${LEAGUE_RULES.maxSquad} jugadores alcanzado en Brócolis`);
          return;
        }
        state.squad.push({ ...p, cards: p.cards || 0, form: p.form || 'steady', starter: false });
        saveState();
        renderAll();
        renderSearchResults(document.getElementById('player-search-input').value);
        showToast(`${p.name} añadido a tu plantilla`);
      });
    }

    container.appendChild(row);
  });
}

document.getElementById('player-search-input').addEventListener('input', (e) => {
  renderSearchResults(e.target.value);
});

document.getElementById('btn-go-search').addEventListener('click', () => {
  switchView('mercado');
  setTimeout(() => document.getElementById('player-search-input').focus(), 60);
});

// Configuración de Worker OCR y lectura de capturas
const WORKER_URL_KEY = 'brocolis_ocr_worker_url';
const workerInput = document.getElementById('ocr-worker-url');
if (workerInput) {
  workerInput.value = localStorage.getItem(WORKER_URL_KEY) || '';
  workerInput.addEventListener('change', (e) => {
    localStorage.setItem(WORKER_URL_KEY, e.target.value.trim());
    showToast('URL del Worker OCR guardada');
  });
}

function enrichToMarketPlayer(rawPlayer) {
  const base = findMatchingLivePlayer(rawPlayer, getAllSearchablePlayers()) || rawPlayer;
  const value = base.value || rawPlayer.value || 1000000;
  const trend24h = base.trend24h ?? 0;
  const avg = base.avg ?? 5.5;
  const startProb = base.startProb ?? 80;
  const suggestedBid = base.status === 'injured' ? 0 : Math.round(value * (trend24h > 100000 ? 1.07 : 1.03));
  const trendK = Math.round(trend24h / 1000);
  return {
    id: base.id || `ocr_${normalizeText(base.name).replace(/\W+/g, '_')}`,
    name: base.name,
    pos: base.pos || 'MC',
    club: base.club || 'LAL',
    avg,
    last5Avg: base.last5Avg ?? avg,
    nextMatch: base.nextMatch || 'Próxima jornada',
    isHome: base.isHome ?? true,
    fixtureDiff: base.fixtureDiff ?? 3,
    midweek: base.midweek ?? null,
    coachRotation: base.coachRotation ?? 5,
    startProb,
    value,
    trend24h,
    photo: base.photo || null,
    status: base.status || 'ok',
    suggestedBid,
    reason: base.note || `${trendK >= 0 ? '+' : ''}${trendK}k/d en Mister · ${startProb}% titularidad`,
  };
}

function matchPlayersFromOcrText(rawText) {
  const textNorm = normalizeText(rawText);
  const catalog = getAllSearchablePlayers();
  const found = new Map();

  for (const p of catalog) {
    const pNorm = normalizeText(p.name);
    const parts = pNorm.split(/\s+/).filter((w) => w.length >= 4);
    const fullMatch = pNorm.length >= 4 && textNorm.includes(pNorm);
    const surname = parts[parts.length - 1];
    const surnameMatch = surname && surname.length >= 5 && new RegExp(`\\b${surname}\\b`).test(textNorm);

    if (fullMatch || surnameMatch) {
      const key = `${pNorm}_${p.club}`;
      if (!found.has(key)) found.set(key, enrichToMarketPlayer(p));
    }
  }
  return Array.from(found.values());
}

async function runLocalTesseractOcr(files) {
  if (!window.Tesseract) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  let combinedText = '';
  for (const file of files) {
    const result = await window.Tesseract.recognize(file, 'spa+eng');
    combinedText += `\n${result?.data?.text || ''}`;
  }
  return combinedText;
}

async function processScreenshots(files, mode) {
  if (!files || files.length === 0) return;
  const workerUrl = localStorage.getItem(WORKER_URL_KEY);

  if (workerUrl) {
    showToast(`Analizando ${files.length} captura(s) en Worker OCR...`);
    try {
      const detectedAll = [];
      for (const file of files) {
        const form = new FormData();
        form.append('image', file);
        form.append('mode', mode);
        const res = await fetch(workerUrl, { method: 'POST', body: form });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const items = data.players || data.items || [];
        items.forEach((item) => detectedAll.push(enrichToMarketPlayer(item)));
      }
      if (mode === 'market' && detectedAll.length > 0) {
        const existing = Array.isArray(state.customMarket) ? state.customMarket : [];
        const { merged, added } = mergeUniquePlayers(existing, detectedAll);
        state.customMarket = merged;
        saveState();
        renderAll();
        showToast(`+${added} nuevos · Total ${merged.length} en mercado`);
      } else if (mode === 'rivals' && activeRivalId && detectedAll.length > 0) {
        const rival = getRivalsList().find((r) => r.id === activeRivalId);
        if (rival) {
          const incoming = detectedAll.map((d) => ({ ...d, clausePrice: Math.round((d.value || 1000000) * 1.5) }));
          const { merged, added } = mergeUniquePlayers(rival.players || [], incoming);
          rival.players = merged;
          saveState();
          renderRivals();
          showToast(`+${added} en ${rival.name} · Total ${merged.length} jug.`);
        }
      } else {
        showToast(`OCR completado: ${detectedAll.length} elementos detectados`);
      }
      return;
    } catch {
      showToast('Fallo en Worker OCR; probando lectura local en el navegador...');
    }
  }

  // Lectura OCR local gratuita (Tesseract.js en tu móvil, sin servidores)
  showToast(`Leyendo ${files.length} captura(s) en el navegador...`);
  try {
    const text = await runLocalTesseractOcr(files);
    const detected = matchPlayersFromOcrText(text);
    if (detected.length === 0) {
      showToast('No se reconocieron nombres claros en la captura. Prueba acercando la lista.');
      return;
    }
    if (mode === 'market') {
      const existing = Array.isArray(state.customMarket) ? state.customMarket : [];
      const { merged, added } = mergeUniquePlayers(existing, detected);
      state.customMarket = merged;
      saveState();
      renderAll();
      showToast(`+${added} nuevos · Total ${merged.length} en mercado`);
    } else if (mode === 'rivals' && activeRivalId) {
      const rival = getRivalsList().find((r) => r.id === activeRivalId);
      if (rival) {
        const incoming = detected.map((d) => ({ ...d, clausePrice: Math.round((d.value || 1000000) * 1.5) }));
        const { merged, added } = mergeUniquePlayers(rival.players || [], incoming);
        rival.players = merged;
        saveState();
        renderRivals();
        showToast(`+${added} en ${rival.name} · Total ${merged.length} jug.`);
      }
    } else {
      showToast(`Detectados ${detected.length} jugadores en la captura`);
    }
  } catch {
    showToast('No se pudo cargar el lector OCR local (revisa tu conexión)');
  }
}

document.getElementById('market-ocr-upload').addEventListener('change', (e) => {
  processScreenshots(e.target.files, 'market');
  e.target.value = '';
});

document.getElementById('btn-clear-market').addEventListener('click', () => {
  state.customMarket = [];
  saveState();
  renderAll();
  showToast('Mercado vaciado para nuevo ciclo');
});

document.getElementById('rival-ocr-upload').addEventListener('change', (e) => {
  processScreenshots(e.target.files, 'rivals');
  e.target.value = '';
});

// Rivales: añadir, editar nombre/saldo, volver, añadir jugador manual y eliminar
let editingRivalId = null;
const addRivalDialog = document.getElementById('add-rival-dialog');

function openRivalDialog(rival = null) {
  editingRivalId = rival ? rival.id : null;
  document.getElementById('add-rival-title').textContent = rival ? 'Editar rival' : 'Añadir rival';
  document.getElementById('rival-name-input').value = rival ? rival.name : '';
  document.getElementById('rival-cash-input').value = rival ? rival.estimatedCash || 0 : 3000000;
  addRivalDialog.showModal();
}

document.getElementById('btn-add-rival').addEventListener('click', () => openRivalDialog(null));
document.getElementById('btn-edit-rival').addEventListener('click', () => {
  const rival = getRivalsList().find((r) => r.id === activeRivalId);
  if (rival) openRivalDialog(rival);
});
document.getElementById('btn-cancel-rival').addEventListener('click', () => addRivalDialog.close());
document.getElementById('add-rival-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('rival-name-input').value.trim();
  const cash = Number(document.getElementById('rival-cash-input').value) || 0;
  if (!name) return;

  if (editingRivalId) {
    const rival = getRivalsList().find((r) => r.id === editingRivalId);
    if (rival) {
      rival.name = name;
      rival.estimatedCash = cash;
      showToast(`Rival actualizado: ${name}`);
    }
  } else {
    const newRival = { id: `riv_${Date.now()}`, name, estimatedCash: cash, lastMatchPts: 0, players: [] };
    getRivalsList().push(newRival);
    activeRivalId = newRival.id;
    showToast(`Rival ${name} añadido`);
  }

  saveState();
  renderRivals();
  addRivalDialog.close();
});

document.getElementById('btn-back-rivals').addEventListener('click', () => {
  activeRivalId = null;
  renderRivals();
});

document.getElementById('btn-delete-rival').addEventListener('click', () => {
  if (!activeRivalId) return;
  state.rivals = getRivalsList().filter((r) => r.id !== activeRivalId);
  activeRivalId = null;
  saveState();
  renderRivals();
  showToast('Rival eliminado');
});

document.getElementById('add-rival-player-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('rival-player-input');
  const q = normalizeText(input.value);
  if (!q || !activeRivalId) return;
  const rival = getRivalsList().find((r) => r.id === activeRivalId);
  if (!rival) return;

  const match = getAllSearchablePlayers().find((p) => normalizeText(p.name).includes(q));
  if (!match) {
    showToast('Jugador no encontrado en el catálogo de LaLiga');
    return;
  }
  rival.players = rival.players || [];
  if (rival.players.some((p) => normalizeText(p.name) === normalizeText(match.name))) {
    showToast(`${match.name} ya está en ${rival.name}`);
    return;
  }
  rival.players.push({
    ...match,
    clausePrice: Math.round((match.value || 1000000) * 1.5),
  });
  input.value = '';
  saveState();
  renderRivals();
  showToast(`${match.name} añadido a ${rival.name}`);
});

// Agente IA Copiloto
function runCopilotQuery(question) {
  const answerEl = document.getElementById('copilot-answer');
  const reply = answerCopilotQuestion(question, {
    squad: state.squad,
    rivals: getRivalsList(),
    market: getActiveMarket(),
    allPlayers: getAllSearchablePlayers(),
    formation: state.formation,
    balance: state.balance,
    maxBidAllowed: getMaxBidAllowed(),
  });
  answerEl.textContent = reply;
  answerEl.classList.remove('hidden');
}

document.getElementById('copilot-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('copilot-input');
  if (!input.value.trim()) return;
  runCopilotQuery(input.value.trim());
});

document.querySelectorAll('[data-ask]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('copilot-input').value = btn.dataset.ask;
    runCopilotQuery(btn.dataset.ask);
  });
});

function applyLivePlayerData(target, match) {
  if (!match) return target;
  target.value = match.value || target.value;
  target.trend24h = match.trend24h ?? target.trend24h;
  if (match.photo) target.photo = match.photo;
  if (typeof match.avg === 'number' && match.avg > 0) target.avg = match.avg;
  if (typeof match.last5Avg === 'number' && match.last5Avg > 0) target.last5Avg = match.last5Avg;
  if (match.nextMatch) target.nextMatch = match.nextMatch;
  if (typeof match.isHome === 'boolean') target.isHome = match.isHome;
  target.midweek = getClubMidweek(target.club);
  if (match.status && match.status !== 'ok') {
    target.status = match.status;
    target.startProb = match.startProb ?? target.startProb;
    if (match.note) target.note = match.note;
  }
  return target;
}

async function hydrateFromDailyJson() {
  try {
    const res = await fetch('./datos_liga.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !Array.isArray(data.players) || data.players.length === 0) return;

    liveCatalog = data.players;
    liveNews = Array.isArray(data.news) ? data.news : [];

    state.squad.forEach((p) => {
      const match = findMatchingLivePlayer(p, liveCatalog);
      applyLivePlayerData(p, match);
    });

    getRivalsList().forEach((r) => {
      (r.players || []).forEach((p) => {
        const match = findMatchingLivePlayer(p, liveCatalog);
        applyLivePlayerData(p, match);
      });
    });

    if (Array.isArray(state.customMarket)) {
      state.customMarket.forEach((p) => {
        const match = findMatchingLivePlayer(p, liveCatalog);
        applyLivePlayerData(p, match);
      });
    }

    const dateStr = new Date(data.updatedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const roundLabel = data.matchday ? ` · ${data.matchday}` : '';
    state.lastUpdated = `Hoy ${dateStr} · ${data.players.length} jug.${roundLabel}`;
    saveState();
    renderAll();
  } catch {
    // Si aún no existe datos_liga.json en local, continúa con datos demo
  }
}

// Exportar copia / Restaurar demo
document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'brocolis-mister-backup.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Copia JSON descargada');
});

document.getElementById('btn-reset-demo').addEventListener('click', () => {
  state = structuredClone(INITIAL_STATE);
  simulatedSwaps = {};
  saveState();
  renderAll();
  showToast('Datos demo restaurados');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeSlot) closeSheet();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

renderAll();
hydrateFromDailyJson();
