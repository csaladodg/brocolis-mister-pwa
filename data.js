export const LEAGUE_RULES = {
  name: 'Brócolis La Liga',
  scoring: 'SofaScore',
  maxSquad: 16,
  debtMultiplier: 0.25, // Saldo + 25% del valor del equipo
  captainMultiplier: 1.5,
  maxChanges: 1,
  bonuses: {
    perPoint: 20000,
    perGoal: 80000,
    idealEleven: 200000,
  },
  clauses: {
    protectionHours: 24,
    maxPaidPerDay: 1,
    maxReceivedPerDay: 1,
    lockBeforeMatchHours: 24,
  },
};

export const FORMATIONS = {
  '3-4-3': { PT: 1, DF: 3, MC: 4, DL: 3 },
  '4-3-3': { PT: 1, DF: 4, MC: 3, DL: 3 },
  '4-4-2': { PT: 1, DF: 4, MC: 4, DL: 2 },
  '3-5-2': { PT: 1, DF: 3, MC: 5, DL: 2 },
  '5-3-2': { PT: 1, DF: 5, MC: 3, DL: 2 },
};

export const INITIAL_STATE = {
  balance: 256201,
  formation: '3-4-3',
  captainId: 'moleiro',
  lastUpdated: 'Hoy 06:15 · SofaScore (Demo)',
  squad: [
    // 11 Titulares iniciales (captura Mister MD) con métricas estadísticas de racha, rival y carga intersemanal
    { id: 'courtois', name: 'T. Courtois', pos: 'PT', club: 'RMA', avg: 5.2, last5Avg: 6.1, nextMatch: 'vs GIR (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 0, startProb: 95, value: 8450000, trend24h: 40000, status: 'ok', cards: 0, form: 'steady', starter: true },
    { id: 'salas', name: 'K. Salas', pos: 'DF', club: 'SEV', avg: 5.8, last5Avg: 6.4, nextMatch: 'vs OSA (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 5, startProb: 95, value: 3120000, trend24h: 85000, status: 'ok', cards: 2, form: 'up', starter: true },
    { id: 'hancko', name: 'D. Hancko', pos: 'DF', club: 'ATM', avg: 5.5, last5Avg: 5.8, nextMatch: 'vs CEL (C)', isHome: true, fixtureDiff: 3, midweek: 'UCL', coachRotation: 10, startProb: 90, value: 5900000, trend24h: 30000, status: 'ok', cards: 1, form: 'steady', starter: true },
    { id: 'grimaldo', name: 'A. Grimaldo', pos: 'DF', club: 'ATM', avg: 7.2, last5Avg: 7.5, nextMatch: 'vs CEL (C)', isHome: true, fixtureDiff: 3, midweek: 'UCL', coachRotation: 8, startProb: 90, value: 11400000, trend24h: 110000, status: 'ok', cards: 3, form: 'steady', starter: true },
    { id: 'simeone', name: 'G. Simeone', pos: 'MC', club: 'ATM', avg: 6.2, last5Avg: 5.5, nextMatch: 'vs CEL (C)', isHome: true, fixtureDiff: 3, midweek: 'UCL', coachRotation: 12, startProb: 80, value: 6800000, trend24h: 140000, status: 'ok', cards: 2, form: 'down', starter: true },
    { id: 'moleiro', name: 'A. Moleiro', pos: 'MC', club: 'VIL', avg: 5.1, last5Avg: 4.4, nextMatch: 'vs GET (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 15, startProb: 85, value: 7200000, trend24h: -30000, status: 'ok', cards: 1, form: 'steady', starter: true },
    { id: 'correia', name: 'F. Correia', pos: 'MC', club: 'SEV', avg: 6.3, last5Avg: 6.8, nextMatch: 'vs OSA (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 5, startProb: 90, value: 4950000, trend24h: 95000, status: 'ok', cards: 2, form: 'steady', starter: true },
    { id: 'gueye', name: 'P. Gueye', pos: 'MC', club: 'VIL', avg: 6.0, last5Avg: 6.5, nextMatch: 'vs GET (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 10, startProb: 85, value: 4300000, trend24h: 25000, status: 'ok', cards: 3, form: 'up', starter: true },
    { id: 'budimir', name: 'A. Budimir', pos: 'DL', club: 'OSA', avg: 7.3, last5Avg: 8.1, nextMatch: 'vs SEV (F)', isHome: false, fixtureDiff: 3, midweek: null, coachRotation: 0, startProb: 95, value: 12100000, trend24h: 160000, status: 'ok', cards: 1, form: 'steady', starter: true },
    { id: 'abde', name: 'A. Ezzalzouli', pos: 'DL', club: 'BET', avg: 6.4, last5Avg: 5.9, nextMatch: 'vs RSO (C)', isHome: true, fixtureDiff: 4, midweek: 'UCL', coachRotation: 15, startProb: 80, value: 6400000, trend24h: 70000, status: 'doubt', cards: 2, form: 'down', note: 'Entrenó parcialmente con el grupo; llega justo al viernes.', starter: true },
    { id: 'nino', name: 'A. Niño', pos: 'DL', club: 'MAL', avg: 7.1, last5Avg: 7.6, nextMatch: 'vs VAL (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 5, startProb: 90, value: 5200000, trend24h: 120000, status: 'ok', cards: 0, form: 'up', starter: true },
    // Banquillo
    { id: 'guler', name: 'A. Güler', pos: 'MC', club: 'RMA', avg: 6.6, last5Avg: 7.4, nextMatch: 'vs GIR (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 18, startProb: 70, value: 7800000, trend24h: 185000, status: 'ok', cards: 1, form: 'up', starter: false },
    { id: 'diomande', name: 'Y. Diomande', pos: 'DL', club: 'RMA', avg: 5.9, last5Avg: 6.2, nextMatch: 'vs GIR (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 20, startProb: 50, value: 3900000, trend24h: 65000, status: 'ok', cards: 0, form: 'up', starter: false },
    { id: 'konate', name: 'I. Konaté', pos: 'DF', club: 'RMA', avg: 5.4, last5Avg: 4.6, nextMatch: 'vs GIR (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 10, startProb: 0, value: 4100000, trend24h: -190000, status: 'injured', cards: 4, form: 'down', note: 'Lesión muscular + 4 amarillas (apercibido). Baja 2 semanas.', starter: false },
    { id: 'navarro', name: 'R. Navarro', pos: 'DF', club: 'ATH', avg: 5.6, last5Avg: 6.0, nextMatch: 'vs ESP (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 5, startProb: 85, value: 2650000, trend24h: 55000, status: 'ok', cards: 2, form: 'steady', starter: false },
  ],
};

export const MARKET_PLAYERS = [
  { id: 'mkt_kub', name: 'T. Kubo', pos: 'MC', club: 'RSO', avg: 6.9, last5Avg: 7.7, nextMatch: 'vs BET (F)', isHome: false, fixtureDiff: 3, midweek: 'UEL', coachRotation: 8, startProb: 95, value: 9800000, trend24h: 240000, status: 'ok', suggestedBid: 10350000, reason: '+240k/d · Racha 7,7 (últ. 5) · 95 % titular' },
  { id: 'mkt_yuri', name: 'Yuri B.', pos: 'DF', club: 'ATH', avg: 6.1, last5Avg: 6.7, nextMatch: 'vs ESP (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 5, startProb: 85, value: 4150000, trend24h: 175000, status: 'ok', suggestedBid: 4520000, reason: 'Entrena con el grupo · En casa vs Espanyol · +175k/d' },
  { id: 'mkt_sancet', name: 'O. Sancet', pos: 'MC', club: 'ATH', avg: 7.4, last5Avg: 8.2, nextMatch: 'vs ESP (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 5, startProb: 90, value: 11200000, trend24h: 210000, status: 'ok', suggestedBid: 11850000, reason: 'Lanza penaltis · Racha 8,2 · +80k por gol en Brócolis' },
  { id: 'mkt_asencio', name: 'R. Asencio', pos: 'DF', club: 'RMA', avg: 6.3, last5Avg: 6.9, nextMatch: 'vs GIR (F)', isHome: false, fixtureDiff: 3, midweek: 'UCL', coachRotation: 5, startProb: 90, value: 3400000, trend24h: 260000, status: 'ok', suggestedBid: 3950000, reason: 'Mayor subida (+260k/d) · Titular fijo por baja de Konaté' },
  { id: 'mkt_muriqi', name: 'V. Muriqi', pos: 'DL', club: 'MLL', avg: 6.5, last5Avg: 6.9, nextMatch: 'vs ALA (C)', isHome: true, fixtureDiff: 2, midweek: null, coachRotation: 0, startProb: 95, value: 6900000, trend24h: 110000, status: 'ok', suggestedBid: 7250000, reason: 'Sin partido entresemana · En casa · 95 % titular' },
  { id: 'mkt_guevara', name: 'A. Guevara', pos: 'MC', club: 'ALA', avg: 4.8, last5Avg: 4.1, nextMatch: 'vs MLL (F)', isHome: false, fixtureDiff: 3, midweek: null, coachRotation: 0, startProb: 0, value: 1850000, trend24h: -160000, status: 'injured', suggestedBid: 0, reason: 'Descartado: pasará por quirófano por fractura facial' },
];

export const NEWS_FEED = [
  { id: 'n1', club: 'BET', tag: 'DUDA EN TU 11', relevant: true, time: 'Hoy · 13:27', title: 'A. Ezzalzouli entrena de forma parcial y mantiene la incógnita para el viernes', impact: 'Tienes a Abde en tu 11 (80 %). Vigila convocatoria mañana.' },
  { id: 'n2', club: 'ATH', tag: 'MERCADO', relevant: true, time: 'Hoy · 12:44', title: 'Yuri ya entrena con el grupo; Dani Vivian sigue al margen', impact: 'Yuri está en tu mercado hoy por 4,15 M y sube +175k/día.' },
  { id: 'n3', club: 'RMA', tag: 'TU BANQUILLO', relevant: true, time: 'Hoy · 11:10', title: 'Konaté descartado para la jornada; R. Asencio apunta al once', impact: 'Konaté en tu banquillo (0 %). Considera venta para liberar plaza.' },
  { id: 'n4', club: 'ALA', tag: 'LALIGA', relevant: false, time: 'Hoy · 13:27', title: 'Ander Guevara pasará por quirófano por una fractura facial', impact: 'Baja confirmada varias semanas. Evitar en mercado.' },
  { id: 'n5', club: 'OSA', tag: 'TU 11', relevant: true, time: 'Hoy · 09:50', title: 'Budimir completa la sesión sin molestias y liderará el ataque', impact: '95 % titularidad confirmada. Media SofaScore 7,3.' },
];

export const RIVALS = [
  {
    id: 'r1',
    name: 'FC Brócoli Supremo',
    estimatedCash: 8450000,
    lastMatchPts: 74,
    players: [
      { id: 'r1_yamal', name: 'L. Yamal', pos: 'DL', club: 'BAR', avg: 8.1, last5Avg: 8.4, startProb: 95, value: 21500000, clausePrice: 24500000, midweek: 'UCL', coachRotation: 5 },
      { id: 'r1_valverde', name: 'F. Valverde', pos: 'MC', club: 'RMA', avg: 7.2, last5Avg: 7.5, startProb: 95, value: 14900000, clausePrice: 18200000, midweek: 'UCL', coachRotation: 5 },
      { id: 'r1_mingueza', name: 'Ó. Mingueza', pos: 'DF', club: 'CEL', avg: 6.5, last5Avg: 7.0, startProb: 95, value: 7100000, clausePrice: 9400000, midweek: 'UEL', coachRotation: 8 },
    ],
  },
  {
    id: 'r2',
    name: 'Rayo Verde',
    estimatedCash: 4120000,
    lastMatchPts: 61,
    players: [
      { id: 'r2_pedri', name: 'Pedri', pos: 'MC', club: 'BAR', avg: 7.6, last5Avg: 7.9, startProb: 95, value: 16400000, clausePrice: 19200000, midweek: 'UCL', coachRotation: 8 },
      { id: 'r2_ayoze', name: 'Ayoze P.', pos: 'DL', club: 'VIL', avg: 7.1, last5Avg: 7.3, startProb: 85, value: 10900000, clausePrice: 14100000, midweek: 'UCL', coachRotation: 10 },
    ],
  },
  {
    id: 'r3',
    name: 'Atlético Lechuga',
    estimatedCash: 1680000,
    lastMatchPts: 53,
    players: [
      { id: 'r3_baena', name: 'Á. Baena', pos: 'MC', club: 'VIL', avg: 7.5, last5Avg: 7.8, startProb: 95, value: 13400000, clausePrice: 15800000, midweek: 'UCL', coachRotation: 5 },
      { id: 'r3_simon', name: 'Unai Simón', pos: 'PT', club: 'ATH', avg: 6.4, last5Avg: 6.8, startProb: 95, value: 6200000, clausePrice: 8500000, midweek: null, coachRotation: 0 },
    ],
  },
  {
    id: 'riv_hermosilla',
    name: 'Hermosilla',
    estimatedCash: 3000000,
    lastMatchPts: 0,
    players: [
      { id: 'h_fortuno', name: 'Á. Fortuño', pos: 'PT', club: 'ESP', avg: 8.6, startProb: 90, value: 5536000, clausePrice: 22144000 },
      { id: 'h_huijsen', name: 'D. Huijsen', pos: 'DF', club: 'RMA', avg: 5.6, startProb: 85, value: 12257000, clausePrice: 30642500 },
      { id: 'h_rincon', name: 'H. Rincón', pos: 'DF', club: 'ATH', avg: 4.9, startProb: 75, value: 2535000, clausePrice: 6337500 },
      { id: 'h_sarr', name: 'M. Sarr', pos: 'DF', club: 'RSO', avg: 4.1, startProb: 70, value: 3873000, clausePrice: 5809500 },
      { id: 'h_rosier', name: 'V. Rosier', pos: 'DF', club: 'OSA', avg: 4.4, startProb: 75, value: 2467000, clausePrice: 7401000 },
      { id: 'h_vicente', name: 'I. Vicente', pos: 'MC', club: 'RAC', avg: 6.5, startProb: 90, value: 13108000, clausePrice: 19662000 },
      { id: 'h_sucic', name: 'L. Sučić', pos: 'MC', club: 'RSO', avg: 6.6, startProb: 85, value: 13028000, clausePrice: 26056000 },
      { id: 'h_casado', name: 'M. Casadó', pos: 'MC', club: 'DEP', avg: 3.7, startProb: 70, value: 1553000, clausePrice: 3106000 },
      { id: 'h_gomez', name: 'M. Gómez', pos: 'MC', club: 'OSA', avg: 5.0, startProb: 80, value: 3667000, clausePrice: 11001000 },
      { id: 'h_rodri', name: 'R. Hernández', pos: 'MC', club: 'BAR', avg: 7.8, startProb: 90, value: 21160000, clausePrice: 42320000 },
      { id: 'h_mikautadze', name: 'G. Mikautadze', pos: 'DL', club: 'VIL', avg: 5.4, startProb: 80, value: 13145000, clausePrice: 19717500 },
      { id: 'h_nico', name: 'N. Williams', pos: 'DL', club: 'ATH', avg: 6.4, startProb: 90, value: 13182000, clausePrice: 26364000 },
      { id: 'h_vini', name: 'V. Júnior', pos: 'DL', club: 'RMA', avg: 5.5, startProb: 90, value: 20213000, clausePrice: 30319500 },
      { id: 'h_zabiri', name: 'Y. Zabiri', pos: 'DL', club: 'RAC', avg: 7.8, startProb: 90, value: 21892500, clausePrice: 32838750 },
    ],
  },
  {
    id: 'riv_adrian_sousa',
    name: 'Adrian Sousa',
    estimatedCash: 3000000,
    lastMatchPts: 0,
    players: [
      { id: 'as_soria', name: 'D. Soria', pos: 'PT', club: 'GET', avg: 5.6, startProb: 90, value: 10061000, clausePrice: 15091500 },
      { id: 'as_laporte', name: 'A. Laporte', pos: 'DF', club: 'ATH', avg: 3.8, startProb: 80, value: 10766000, clausePrice: 16149000 },
      { id: 'as_mandi', name: 'A. Mandi', pos: 'DF', club: 'LEV', avg: 4.2, startProb: 80, value: 2643000, clausePrice: 3964500 },
      { id: 'as_salinas', name: 'J. Salinas', pos: 'DF', club: 'RAC', avg: 2.8, startProb: 75, value: 2207000, clausePrice: 3310500 },
      { id: 'as_tchouameni', name: 'A. Tchouaméni', pos: 'MC', club: 'RMA', avg: 5.0, startProb: 85, value: 11500000, clausePrice: 17250000 },
      { id: 'as_dsuarez', name: 'D. Suárez', pos: 'MC', club: 'ALA', avg: 4.8, startProb: 80, value: 1148000, clausePrice: 1722000 },
      { id: 'as_dejong', name: 'F. De Jong', pos: 'MC', club: 'BAR', avg: 5.0, startProb: 0, status: 'injured', value: 6862000, clausePrice: 10293000 },
      { id: 'as_gorrotxategi', name: 'J. Gorrotxategi', pos: 'MC', club: 'RSO', avg: 3.4, startProb: 75, value: 1946000, clausePrice: 2919000 },
      { id: 'as_klee', name: 'K. Lee', pos: 'MC', club: 'ATM', avg: 6.0, startProb: 85, value: 13919000, clausePrice: 20878500 },
      { id: 'as_agoume', name: 'L. Agoumé', pos: 'MC', club: 'SEV', avg: 5.1, startProb: 85, value: 10264000, clausePrice: 15396000 },
      { id: 'as_iromero', name: 'I. Romero', pos: 'DL', club: 'SEV', avg: 4.7, startProb: 85, value: 4305000, clausePrice: 6457500 },
      { id: 'as_mbappe', name: 'K. Mbappé', pos: 'DL', club: 'RMA', avg: 10.7, startProb: 95, value: 25230000, clausePrice: 37845000 },
      { id: 'as_sadiq', name: 'U. Sadiq', pos: 'DL', club: 'VAL', avg: 3.9, startProb: 50, status: 'doubt', value: 1314000, clausePrice: 1971000 },
    ],
  },
];

export const PLAYER_CATALOG = [
  { id: 'cat_yamal', name: 'L. Yamal', pos: 'DL', club: 'BAR', avg: 8.1, startProb: 95, value: 21500000, trend24h: 220000, status: 'ok' },
  { id: 'cat_raphinha', name: 'Raphinha', pos: 'DL', club: 'BAR', avg: 8.0, startProb: 95, value: 19800000, trend24h: 180000, status: 'ok' },
  { id: 'cat_pedri', name: 'Pedri', pos: 'MC', club: 'BAR', avg: 7.6, startProb: 95, value: 16400000, trend24h: 150000, status: 'ok' },
  { id: 'cat_lewan', name: 'R. Lewandowski', pos: 'DL', club: 'BAR', avg: 7.4, startProb: 90, value: 17200000, trend24h: -40000, status: 'ok' },
  { id: 'cat_mbappe', name: 'K. Mbappé', pos: 'DL', club: 'RMA', avg: 7.7, startProb: 95, value: 22000000, trend24h: 190000, status: 'ok' },
  { id: 'cat_vini', name: 'Vinícius Jr.', pos: 'DL', club: 'RMA', avg: 7.8, startProb: 95, value: 21200000, trend24h: 120000, status: 'ok' },
  { id: 'cat_bellingham', name: 'J. Bellingham', pos: 'MC', club: 'RMA', avg: 7.5, startProb: 95, value: 18500000, trend24h: 95000, status: 'ok' },
  { id: 'cat_valverde', name: 'F. Valverde', pos: 'MC', club: 'RMA', avg: 7.2, startProb: 95, value: 14900000, trend24h: 80000, status: 'ok' },
  { id: 'cat_julian', name: 'J. Álvarez', pos: 'DL', club: 'ATM', avg: 7.3, startProb: 90, value: 15600000, trend24h: 170000, status: 'ok' },
  { id: 'cat_griezmann', name: 'A. Griezmann', pos: 'DL', club: 'ATM', avg: 7.1, startProb: 90, value: 13800000, trend24h: 45000, status: 'ok' },
  { id: 'cat_baena', name: 'Á. Baena', pos: 'MC', club: 'VIL', avg: 7.5, startProb: 95, value: 13400000, trend24h: 140000, status: 'ok' },
  { id: 'cat_ayoze', name: 'Ayoze P.', pos: 'DL', club: 'VIL', avg: 7.1, startProb: 85, value: 10900000, trend24h: 90000, status: 'ok' },
  { id: 'cat_nico', name: 'Nico Williams', pos: 'DL', club: 'ATH', avg: 7.0, startProb: 90, value: 14200000, trend24h: 110000, status: 'ok' },
  { id: 'cat_inaki', name: 'I. Williams', pos: 'DL', club: 'ATH', avg: 6.8, startProb: 95, value: 11800000, trend24h: 60000, status: 'ok' },
  { id: 'cat_simon', name: 'Unai Simón', pos: 'PT', club: 'ATH', avg: 6.4, startProb: 95, value: 6200000, trend24h: 75000, status: 'ok' },
  { id: 'cat_vivian', name: 'D. Vivian', pos: 'DF', club: 'ATH', avg: 6.3, startProb: 60, value: 6900000, trend24h: -80000, status: 'doubt' },
  { id: 'cat_remiro', name: 'Á. Remiro', pos: 'PT', club: 'RSO', avg: 6.2, startProb: 95, value: 5800000, trend24h: 40000, status: 'ok' },
  { id: 'cat_zubi', name: 'M. Zubimendi', pos: 'MC', club: 'RSO', avg: 6.7, startProb: 95, value: 9400000, trend24h: 65000, status: 'ok' },
  { id: 'cat_isco', name: 'Isco', pos: 'MC', club: 'BET', avg: 7.4, startProb: 90, value: 12900000, trend24h: 210000, status: 'ok' },
  { id: 'cat_locelso', name: 'G. Lo Celso', pos: 'MC', club: 'BET', avg: 7.0, startProb: 85, value: 10400000, trend24h: 50000, status: 'ok' },
  { id: 'cat_aspas', name: 'I. Aspas', pos: 'DL', club: 'CEL', avg: 7.2, startProb: 90, value: 11500000, trend24h: 35000, status: 'ok' },
  { id: 'cat_mingueza', name: 'Ó. Mingueza', pos: 'DF', club: 'CEL', avg: 6.5, startProb: 95, value: 7100000, trend24h: 115000, status: 'ok' },
  { id: 'cat_joan', name: 'Joan García', pos: 'PT', club: 'ESP', avg: 6.6, startProb: 95, value: 5400000, trend24h: 130000, status: 'ok' },
  { id: 'cat_maffeo', name: 'P. Maffeo', pos: 'DF', club: 'MLL', avg: 5.9, startProb: 90, value: 3600000, trend24h: 45000, status: 'ok' },
];
