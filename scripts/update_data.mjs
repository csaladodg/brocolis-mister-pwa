/**
 * Script de actualización diaria (Zero-Ops) para Brócolis Mister Copilot.
 * 1. Extrae los ~480 jugadores reales de Mister Fantasy desde Comuniate (precio, subida/bajada 24h, posición, club y foto).
 * 2. Extrae lesionados y sancionados en vivo desde FútbolFantasy.
 * 3. Valida el esquema mínimo y solo sobrescribe datos_liga.json si la extracción es íntegra.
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
  'Elche': 'ELC',
  'Espanyol': 'ESP',
  'Getafe': 'GET',
  'Girona': 'GIR',
  'Las Palmas': 'LPA',
  'Leganés': 'LEG',
  'Levante': 'LEV',
  'Mallorca': 'MLL',
  'Osasuna': 'OSA',
  'Oviedo': 'OVI',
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

function toClubCode(clubName = '') {
  for (const [k, code] of Object.entries(CLUB_CODES)) {
    if (clubName.toLowerCase().includes(k.toLowerCase())) return code;
  }
  return clubName.slice(0, 3).toUpperCase() || 'LAL';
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

    const clubCode = teamMatch ? toClubCode(teamMatch[1]) : 'LAL';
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
      avg: 5.5,
    });
  }
  return players;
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
        const isDoubt = /duda|apercibido/i.test(statusText + ' ' + reason);

        alerts.set(name.toLowerCase(), {
          status: isDoubt ? 'doubt' : 'injured',
          startProb: isDoubt ? 50 : 0,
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
      // Si falla una fuente secundaria, continuamos con los datos de mercado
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
    // Si falla el RSS, continuamos con los partes médicos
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
      const batch = parseComuniateCards(html);
      if (batch.length === 0) break;
      for (const p of batch) {
        if (!byId.has(p.id)) byId.set(p.id, p);
      }
      if (batch.length < 50) break;
    }

    const players = Array.from(byId.values());
    if (players.length < 100) {
      throw new Error(`Extracción insuficiente (${players.length} jugadores). Se conserva el último JSON válido.`);
    }

    const [{ alerts, news: medicalNews }, jpNews] = await Promise.all([
      fetchInjuriesAndSanctions(),
      fetchJornadaPerfectaRSS(),
    ]);
    const news = [...jpNews, ...medicalNews];

    // Cruzar lesionados/sancionados por coincidencia de nombre o apellido
    for (const p of players) {
      const pLower = p.name.toLowerCase();
      const hit = alerts.get(pLower);
      if (hit) {
        p.status = hit.status;
        p.startProb = hit.startProb;
        p.note = hit.note;
      }
    }

    const payload = {
      updatedAt: new Date().toISOString(),
      sourceStatus: 'ok',
      playerCount: players.length,
      players,
      news,
    };

    await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
    console.log(`OK: ${players.length} jugadores reales de Mister y ${news.length} partes médicos guardados.`);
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
