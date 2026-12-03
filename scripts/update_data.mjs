/**
 * Script de actualización diaria (Zero-Ops) para Brócolis Mister Copilot.
 * 1. Precios, tendencias 24h, posiciones, clubes y fotos reales desde Comuniate (Mister).
 * 2. Medias reales de Mister SofaScore (total, casa y fuera) desde FútbolFantasy Analytics (col 40).
 * 3. Calendario real de la próxima jornada de LaLiga desde FútbolFantasy Calendario.
 * 4. Lesionados, sancionados y noticias en vivo desde FútbolFantasy + Jornada Perfecta RSS.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const OUTPUT_PATH = path.resolve(process.cwd(), 'datos_liga.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

const CLUB_CODES = {
  'Alavés': 'ALA',
  'Athletic': 'ATH',
  'Atlético': 'ATM',
  'Barcelona': 'BAR',
  'Betis': 'BET',
  'Celta': 'CEL',
  'Deportivo': 'DEP',
  'Elche': 'ELC',
  'Espanyol': 'ESP',
  'Getafe': 'GET',
  'Girona': 'GIR',
  'Las Palmas': 'LPA',
  'Leganés': 'LEG',
  'Levante': 'LEV',
  'Málaga': 'MAL',
  'Mallorca': 'MLL',
  'Osasuna': 'OSA',
  'Oviedo': 'OVI',
  'Racing': 'RAC',
  'Rayo': 'RAY',
  'Real Madrid': 'RMA',
  'Real Sociedad': 'RSO',
  'Sevilla': 'SEV',
  'Valencia': 'VAL',
  'Valladolid': 'VLL',
  'Villarreal': 'VIL',
};

const CLUB_EUROPE_2026_27 = {
  BAR: 'UCL',
  RMA: 'UCL',
  ATM: 'UCL',
  VIL: 'UCL',
  BET: 'UCL',
  CEL: 'UEL',
  RSO: 'UEL',
  GET: 'UECL',
};

function normalizeText(str = '') {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function toClubCode(clubName = '') {
  const norm = normalizeText(clubName);
  for (const [k, code] of Object.entries(CLUB_CODES)) {
    if (norm.includes(normalizeText(k))) return code;
  }
  return null;
}

function normalizePos(rawPos) {
  const p = rawPos.trim().toUpperCase();
  if (p === 'MD') return 'MC';
  if (p === 'POR') return 'PT';
  return p;
}

async function fetchComuniatePage(page) {
  const body = new URLSearchParams({
    pagina: String(page),
    periodo: '1',
    id_equipo: '0',
    posicion: '0',
    nombre_jugador: '',
    precio_min: '0',
    precio_max: '0',
    usar_rango_precio: '0',
  });
  const res = await fetch('https://www.comuniate.com/ajax/mercado/mister_subidas_bajadas_carga.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} en Comuniate página ${page}`);
  return res.text();
}

function parseComuniateCards(html) {
  const players = [];
  const cards = html.split('class="ficha-player').slice(1);

  for (const card of cards) {
    const idMatch = card.match(/ver_observaciones_mercado\('(\d+)'/);
    const posMatch = card.match(/class="player-pos[^"]*">([^<]+)</);
    const faceMatch = card.match(/class="player-face"\s+src="([^"]+)"/);
    const teamMatch = card.match(/class="player-team"[^>]*alt="([^"]+)"/);
    const nameMatch = card.match(/class="player-name">([^<]+)</);
    const priceMatch = card.match(/class="player-price">([\d.]+)€?</);
    const diffMatch = card.match(/class="player-value\s+(up|down)">([+-]?[\d.]+)€?</);

    if (!nameMatch || !priceMatch) continue;

    const name = nameMatch[1].trim();
    const value = Number(priceMatch[1].replace(/\./g, ''));
    let trend24h = 0;
    if (diffMatch) {
      const num = Number(diffMatch[2].replace(/[+.]/g, ''));
      trend24h = diffMatch[1] === 'down' && num > 0 ? -num : num;
    }

    const clubCode = teamMatch ? toClubCode(teamMatch[1]) : null;
    if (!clubCode) continue;
    players.push({
      id: idMatch ? `com_${idMatch[1]}` : `com_${name.toLowerCase().replace(/\W+/g, '_')}`,
      name,
      pos: posMatch ? normalizePos(posMatch[1]) : 'MC',
      club: clubCode,
      clubFull: teamMatch ? teamMatch[1].trim() : 'LaLiga',
      midweek: CLUB_EUROPE_2026_27[clubCode] || null,
      value,
      trend24h,
      photo: faceMatch ? faceMatch[1] : null,
      status: 'ok',
      startProb: 80,
      avg: 5.0,
    });
  }
  return players;
}

/**
 * Extrae las medias reales de Mister SofaScore (total, casa y fuera) desde FútbolFantasy.
 */
async function fetchSofascoreStats() {
  const statsByKey = new Map();
  try {
    const res = await fetch('https://www.futbolfantasy.com/analytics/estadisticas-puntos', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return statsByKey;
    const html = await res.text();
    const rows = html.split('<tr').slice(1);

    for (const row of rows) {
      const nameMatch = row.match(/class="player-name"[^>]*>(?:<span[^>]*>([^<]+)<\/span>)?/);
      const teamMatch = row.match(/class="player-equipo"[\s\S]*?<span>([^<]+)<\/span>/);
      const matchesMatch = row.match(/data-value="partidos"[^>]*data-total="(\d+)"/);
      const avgMatch = row.match(/data-value="40-totalPorPartido"[^>]*data-total="([^"]*)"[^>]*data-casa="([^"]*)"[^>]*data-fuera="([^"]*)"/);

      if (!nameMatch || !avgMatch) continue;
      const fullName = (nameMatch[1] || '').trim();
      const clubCode = teamMatch ? toClubCode(teamMatch[1]) : null;
      const avg = Number(avgMatch[1]);
      const homeAvg = Number(avgMatch[2]);
      const awayAvg = Number(avgMatch[3]);
      const matches = matchesMatch ? Number(matchesMatch[1]) : 0;

      if (!fullName || Number.isNaN(avg)) continue;

      const entry = {
        fullName,
        club: clubCode,
        avg: Number(avg.toFixed(1)),
        homeAvg: Number.isNaN(homeAvg) ? avg : Number(homeAvg.toFixed(1)),
        awayAvg: Number.isNaN(awayAvg) ? avg : Number(awayAvg.toFixed(1)),
        matches,
      };
      statsByKey.set(`${normalizeText(fullName)}_${clubCode || ''}`, entry);
    }
  } catch {
    // Si falla estadísticas, se conserva el valor base
  }
  return statsByKey;
}

/**
 * Extrae los próximos partidos de LaLiga desde FútbolFantasy Calendario.
 */
async function fetchNextFixtures() {
  const fixturesByClub = new Map();
  let kickoffAt = null;
  try {
    const res = await fetch('https://www.futbolfantasy.com/laliga/calendario', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return { fixturesByClub, matchdayLabel: null, kickoffAt: null };
    const html = await res.text();

    // Buscar partidos con fecha próxima (<div class="date">) donde ambos equipos sean de LaLiga
    const cards = html.split('class="partido').slice(1);
    let currentRound = null;

    for (const card of cards) {
      const hasDate = card.includes('class="date"');
      if (!hasDate) continue;

      const tsMatch = card.match(/data-timestamp="(\d+)"/);
      if (!kickoffAt && tsMatch) {
        const ms = Number(tsMatch[1]) * (tsMatch[1].length <= 10 ? 1000 : 1);
        if (!Number.isNaN(ms) && ms > Date.now()) {
          kickoffAt = new Date(ms).toISOString();
        }
      }

      const roundMatch = card.match(/class="fase">\s*([^<]+?)\s*</);
      const localMatch = card.match(/class="equipo local"[\s\S]*?alt="([^"]+)"/);
      const awayMatch = card.match(/class="equipo visitante"[\s\S]*?alt="([^"]+)"/);

      if (!localMatch || !awayMatch) continue;
      const homeCode = toClubCode(localMatch[1]);
      const awayCode = toClubCode(awayMatch[1]);
      if (!homeCode || !awayCode) continue;

      const roundText = roundMatch ? roundMatch[1].trim() : null;
      if (!currentRound && roundText) currentRound = roundText;
      if (currentRound && roundText && roundText !== currentRound) continue;

      if (!fixturesByClub.has(homeCode)) {
        fixturesByClub.set(homeCode, { nextMatch: `vs ${awayCode} (C)`, isHome: true, opponent: awayCode });
      }
      if (!fixturesByClub.has(awayCode)) {
        fixturesByClub.set(awayCode, { nextMatch: `vs ${homeCode} (F)`, isHome: false, opponent: homeCode });
      }
      if (fixturesByClub.size >= 20) break;
    }

    return { fixturesByClub, matchdayLabel: currentRound, kickoffAt };
  } catch {
    return { fixturesByClub, matchdayLabel: null, kickoffAt: null };
  }
}

async function fetchStandingsAndTeams() {
  const diffByClub = new Map();
  const teamUrls = [];
  try {
    const res = await fetch('https://www.futbolfantasy.com/laliga/clasificacion', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { diffByClub, teamUrls };
    const html = await res.text();

    // Extraer enlaces oficiales de los 20 equipos de Primera
    const linkMatches = [...html.matchAll(/href="(https:\/\/www\.futbolfantasy\.com\/laliga\/equipos\/[^"]+)"\s+title="([^"]+)"/gi)];
    const seenUrls = new Set();
    for (const m of linkMatches) {
      const code = toClubCode(m[2]);
      if (code && !seenUrls.has(m[1])) {
        seenUrls.add(m[1]);
        teamUrls.push({ url: m[1], club: code, clubFull: m[2].trim() });
      }
      if (teamUrls.length >= 20) break;
    }

    const rows = html.split('<tr').slice(1);
    let rank = 0;
    for (const row of rows) {
      const teamMatch = row.match(/alt="([^"]+)"/) || row.match(/class="nombre"[^>]*>([^<]+)</);
      if (!teamMatch) continue;
      const code = toClubCode(teamMatch[1]);
      if (!code || diffByClub.has(code)) continue;
      rank++;
      const diff = rank <= 4 ? 5 : rank <= 8 ? 4 : rank <= 12 ? 3 : rank <= 16 ? 2 : 1;
      diffByClub.set(code, diff);
      if (rank >= 20) break;
    }
  } catch {
    // Usar dificultad neutra si falla
  }
  return { diffByClub, teamUrls };
}

function mapFFPosition(raw = '') {
  const r = raw.toUpperCase();
  if (r.includes('POR')) return 'PT';
  if (r.includes('DEF')) return 'DF';
  if (r.includes('MED')) return 'MC';
  if (r.includes('DEL')) return 'DL';
  return 'MC';
}

async function fetchMissingPlayersFromTeams(teamUrls) {
  const extraPlayers = [];
  await Promise.all(
    teamUrls.map(async ({ url, club, clubFull }) => {
      try {
        const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
        if (!res.ok) return;
        const html = await res.text();
        const cards = html.split('class="camiseta').slice(1);
        for (const c of cards) {
          const nameMatch = c.match(/alt="([^"]{2,45})"/);
          const posMatch = c.match(/icon-(POR|DEF|MED|DEL)/i);
          const photoMatch = c.match(/data-src="(https:\/\/media\.futbolfantasy\.com\/[^"]+)"/);
          const misterValMatch = c.match(/alineacion-valor-mister"[\s\S]{0,180}?>([\d.]+)</);
          if (!nameMatch) continue;
          const name = nameMatch[1].trim();
          const val = misterValMatch ? Number(misterValMatch[1].replace(/\./g, '')) : 0;
          extraPlayers.push({
            id: `ff_${club}_${normalizeText(name).replace(/\W+/g, '_')}`,
            name,
            pos: posMatch ? mapFFPosition(posMatch[1]) : 'MC',
            club,
            clubFull,
            midweek: CLUB_EUROPE_2026_27[club] || null,
            value: val >= 150000 ? val : 500000,
            trend24h: 0,
            photo: photoMatch ? photoMatch[1] : null,
            status: 'ok',
            startProb: 65,
            avg: 5.0,
          });
        }
      } catch {
        // Ignorar fallo puntual de un equipo
      }
    })
  );
  return extraPlayers;
}

async function fetchProbableLineups() {
  const probsByName = new Map();
  try {
    const res = await fetch('https://www.futbolfantasy.com/laliga/alineaciones-probables', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return probsByName;
    const html = await res.text();
    const blocks = html.split('class="jugador').slice(1);
    for (const b of blocks) {
      const nameMatch = b.match(/class="nombre"[^>]*>([^<]+)</) || b.match(/>([A-ZÁÉÍÓÚÑa-záéíóúñ.\s-]{3,30})<\/a>/);
      const pctMatch = b.match(/(\d{2,3})\s*%/);
      if (!nameMatch || !pctMatch) continue;
      const prob = Math.max(0, Math.min(100, Number(pctMatch[1])));
      if (!Number.isNaN(prob)) {
        probsByName.set(normalizeText(nameMatch[1]), prob);
      }
    }
  } catch {
    // Opcional
  }
  return probsByName;
}

async function fetchInjuriesAndSanctions() {
  const alerts = new Map();
  const news = [];

  for (const [url, type] of [
    ['https://www.futbolfantasy.com/laliga/lesionados', 'LESIÓN'],
    ['https://www.futbolfantasy.com/laliga/sancionados', 'SANCIÓN'],
  ]) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const html = await res.text();
      const blocks = html.split('class="jugador">').slice(1);

      for (const b of blocks) {
        const nameMatch = b.match(/^([^<]+)<\/a>/);
        const reasonMatch = b.match(/class="lesion">([^<]+)</) || b.match(/class="comentario">[\s\S]*?<span[^>]*>([^<]+)</);
        const statusMatch = b.match(/class="rounded-card__status[^"]*">([^<]+)</);

        if (!nameMatch) continue;
        const name = nameMatch[1].trim();
        const reason = reasonMatch ? reasonMatch[1].trim() : type;
        const statusText = statusMatch ? statusMatch[1].trim() : '';
        const isDoubt = /duda|apercibido/i.test(`${statusText} ${reason}`);
        const isApercibido = /apercibido|4 amarillas/i.test(`${statusText} ${reason}`);

        alerts.set(normalizeText(name), {
          status: isDoubt ? 'doubt' : 'injured',
          startProb: isDoubt ? 50 : 0,
          cards: isApercibido ? 4 : 0,
          note: `${reason}${statusText ? ` · ${statusText}` : ''}`,
        });

        if (news.length < 25) {
          news.push({
            id: `ff_${news.length + 1}`,
            club: type,
            tag: type,
            relevant: false,
            time: 'Actualizado hoy',
            title: `${name}: ${reason}`,
            impact: statusText || 'Parte médico oficial de FútbolFantasy.',
          });
        }
      }
    } catch {
      // Continuar si falla una fuente
    }
  }

  return { alerts, news };
}

async function fetchJornadaPerfectaRSS() {
  const articles = [];
  try {
    const res = await fetch('https://www.jornadaperfecta.com/feed/', {
      headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return articles;
    const xml = await res.text();
    const items = xml.split('<item>').slice(1, 16);

    for (const item of items) {
      const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const dateMatch = item.match(/<pubDate>([^<]+)<\/pubDate>/i);
      const descMatch = item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i);
      const linkMatch = item.match(/<link>([^<]+)<\/link>/i);

      if (!titleMatch) continue;
      const title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
      const rawDesc = descMatch ? descMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '';
      const impact = rawDesc.length > 140 ? `${rawDesc.slice(0, 137)}...` : rawDesc;
      const time = dateMatch
        ? new Date(dateMatch[1]).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : 'Hoy';

      articles.push({
        id: `jp_${articles.length + 1}`,
        club: 'JP',
        tag: 'ÚLTIMA HORA',
        relevant: false,
        time,
        title,
        impact: impact || 'Noticia en vivo de Jornada Perfecta.',
        url: linkMatch ? linkMatch[1].trim() : null,
      });
    }
  } catch {
    // Continuar sin RSS si hay fallo puntual
  }
  return articles;
}

async function run() {
  let existing = null;
  try {
    existing = JSON.parse(await fs.readFile(OUTPUT_PATH, 'utf8'));
  } catch {
    // Sin archivo previo
  }

  try {
    const byId = new Map();
    for (let page = 1; page <= 12; page++) {
      const html = await fetchComuniatePage(page);
      const rawCount = (html.match(/class="ficha-player/g) || []).length;
      if (rawCount === 0) break;
      const batch = parseComuniateCards(html);
      for (const p of batch) {
        if (!byId.has(p.id)) byId.set(p.id, p);
      }
      if (rawCount < 50) break;
    }

    const players = Array.from(byId.values());
    if (players.length < 100) {
      throw new Error(`Extracción insuficiente (${players.length} jugadores). Se conserva el último JSON válido.`);
    }

    const [sofascoreMap, { fixturesByClub, matchdayLabel, kickoffAt }, { diffByClub, teamUrls }, probsByName, { alerts, news: medicalNews }, jpNews] = await Promise.all([
      fetchSofascoreStats(),
      fetchNextFixtures(),
      fetchStandingsAndTeams(),
      fetchProbableLineups(),
      fetchInjuriesAndSanctions(),
      fetchJornadaPerfectaRSS(),
    ]);

    // Completar con todos los jugadores de las 20 plantillas de Primera (ej. Diego López, Jon Martín)
    const teamPlayers = await fetchMissingPlayersFromTeams(teamUrls);
    const existingKeys = new Set(players.map((p) => `${normalizeText(p.name)}_${p.club}`));
    for (const tp of teamPlayers) {
      const key = `${normalizeText(tp.name)}_${tp.club}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        players.push(tp);
      }
    }

    const statsList = Array.from(sofascoreMap.values());
    let statsMatched = 0;

    for (const p of players) {
      const pNorm = normalizeText(p.name);
      const lastWord = pNorm.split(/\s+/).pop();

      // 1. Cruzar calendario real y dificultad del rival
      const fix = fixturesByClub.get(p.club);
      if (fix) {
        p.nextMatch = fix.nextMatch;
        p.isHome = fix.isHome;
        if (diffByClub.has(fix.opponent)) {
          p.fixtureDiff = diffByClub.get(fix.opponent);
        }
      }

      // 2. Cruzar medias reales de Mister SofaScore (total y casa/fuera)
      const statHit =
        sofascoreMap.get(`${pNorm}_${p.club}`) ||
        statsList.find((s) => s.club === p.club && lastWord && lastWord.length >= 4 && normalizeText(s.fullName).includes(lastWord));

      if (statHit) {
        p.avg = statHit.avg;
        p.last5Avg = p.isHome ? statHit.homeAvg : statHit.awayAvg;
        p.matchesPlayed = statHit.matches;
        statsMatched++;
      }

      // 3. Cruzar titularidad probable si existe en FútbolFantasy
      const probHit = probsByName.get(pNorm) ?? (lastWord && lastWord.length >= 5 ? probsByName.get(lastWord) : undefined);
      if (typeof probHit === 'number') {
        p.startProb = probHit;
      }

      // 4. Cruzar lesionados/sancionados/apercibidos
      const alertHit = alerts.get(pNorm);
      if (alertHit) {
        p.status = alertHit.status;
        p.startProb = alertHit.startProb;
        if (alertHit.cards) p.cards = alertHit.cards;
        p.note = alertHit.note;
      }
    }

    const payload = {
      updatedAt: new Date().toISOString(),
      sourceStatus: 'ok',
      matchday: matchdayLabel,
      kickoffAt,
      playerCount: players.length,
      statsMatched,
      fixturesCount: fixturesByClub.size,
      players,
      news: [...jpNews, ...medicalNews],
    };

    await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
    console.log(
      `OK: ${players.length} jugadores Mister, ${statsMatched} con media SofaScore real, ${fixturesByClub.size} clubes con cruce (${matchdayLabel || 'próxima jornada'}) y ${payload.news.length} noticias.`
    );
  } catch (err) {
    console.warn(`Aviso: ${err.message}`);
    if (existing) {
      console.log('Conservando datos_liga.json anterior.');
      process.exit(0);
    }
    process.exit(1);
  }
}

run();
