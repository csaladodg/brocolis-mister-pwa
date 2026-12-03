# Bitácora del Proyecto — Brócolis Mister Copilot (PWA)

**Fecha de corte:** 2026-12-03  
**Repositorio GitHub:** `https://github.com/csaladodg/brocolis-mister-pwa.git` (rama `main`)  
**Versión activa en producción:** `v=14` (desplegada en Cloudflare Pages desde GitHub, coste 0 €/mes)  
**Reglamento de referencia:** **Brócolis La Liga** (`https://constitucion-brocolis.netlify.app/`)

---

## 1. Qué se ha construido y cómo funciona

Aplicación web progresiva (PWA) móvil-first para gestionar **Mister Fantasy** sin depender del ordenador encendido ni de servidores de pago:

* **Frontend estático en Cloudflare Pages:**
  * [index.html](index.html), [styles.css](styles.css), [app.js](app.js), [data.js](data.js), [engine.js](engine.js), [manifest.json](manifest.json), [sw.js](sw.js).
  * **Estado privado Local-First:** tu plantilla, saldo, rivales, cláusulas y mercado escaneado se guardan en `localStorage` del móvil, con exportación/importación JSON en 1 clic desde **Liga**.
* **4 pantallas principales en zona del pulgar:**
  1. **`Equipo`:** campo táctico editable 1 a 1 (tocar titular para cambiar por suplente, quitar del 11 dejando hueco `+ libre`, asignar Capitán Leyenda `C x1.5` o simular fichaje), selector de formación (`3-4-3`, `4-3-3`, `4-4-2`, `3-5-2`, `5-3-2`), filtro de dudas, botón **`MagIA 11`**, botón **`Eliminar`** en campo y banquillo, y **`Diagnóstico estadístico del equipo`** (línea más floja, ventas urgentes y fichajes viables).
  2. **`Mercado`:** buscador instantáneo sobre los 484 jugadores reales de LaLiga, subida acumulativa de capturas con **OCR en navegador (`Tesseract.js`)**, botón `×` por jugador y botón `Limpiar` para cambio de ciclo.
  3. **`Noticias`:** feed oscuro filtrado para tu plantilla o toda LaLiga.
  4. **`Liga`:** **Copiloto IA de Liga** (responde sobre cláusulas, ventas, rotaciones, deuda y jugadores concretos), **Rivales estilo Mister** (añadir, editar nombre/saldo, eliminar, ver plantilla con cláusulas y rentabilidad `xPts/M€`, y subir capturas por rival), reglas activas de Brócolis y copia de seguridad.

---

## 2. Fuentes de datos reales y automatización

El script [scripts/update_data.mjs](scripts/update_data.mjs) se ejecuta cada mañana a las **06:30 CET** vía GitHub Actions ([.github/workflows/daily-update.yml](.github/workflows/daily-update.yml)) y genera [datos_liga.json](datos_liga.json):

1. **Comuniate (`mister_subidas_bajadas_carga.php`):** 484 jugadores reales de Mister con precio diario, variación 24 h, club, posición y URL de foto de cara.
2. **FútbolFantasy Analytics (`estadisticas-puntos`, col `40-totalPorPartido`):** medias reales de **Mister SofaScore** (total, casa y fuera) para 383 jugadores con minutos en la temporada.
3. **FútbolFantasy Calendario (`laliga/calendario`):** cruces reales de la próxima jornada (`Jornada 15`), indicando rival y si juega en casa `(C)` o fuera `(F)`.
4. **FútbolFantasy Lesionados/Sancionados + Jornada Perfecta RSS:** 40 alertas médicas, sanciones y noticias de última hora en vivo.
5. **Competiciones europeas reales 2026/27 (`CLUB_EUROPE_2026_27`):** `UCL` (BAR, RMA, ATM, VIL, BET), `UEL` (CEL, RSO), `UECL` (GET).

---

## 3. Errores encontrados y cómo se corrigieron

1. **Caché del Service Worker servía versiones antiguas:** se cambió `sw.js` a estrategia *network-first* y se añadió versionado explícito (`?v=N`) en `index.html`.
2. **Solapamiento en cabecera móvil con saldos negativos:** al mostrar `-4.020.000 €`, el pill `Saldo` pisaba el título. Corregido en `styles.css` con `min-width: 0; flex: 1` y truncado con elipsis.
3. **`MagIA 11` sacaba al Capitán Leyenda al banquillo:** corregido en `app.js` fijando primero a `state.captainId` en su puesto antes de optimizar el resto de la formación.
4. **Botón `Fichar` seguía activo tras comprar y doble punto en toast:** corregido deshabilitando el botón como `En tu plantilla` y limpiando el punto final del nombre en el toast.
5. **URL inicial de Comuniate daba `HTTP 404`:** localizada la ruta POST interna real (`mister_subidas_bajadas_carga.php`) con paginación completa.
6. **Noticias de ejemplo mezcladas con noticias reales:** `renderNews()` oculta `NEWS_FEED` demo automáticamente en cuanto existen `liveNews` reales de Jornada Perfecta y FútbolFantasy.
7. **Iniciales superpuestas sobre avatares:** eliminadas de `.avatar-fallback` en `app.js` y `styles.css`, dejando silueta SVG limpia cuando falta foto.
8. **OCR sobrescribía capturas anteriores:** añadido `mergeUniquePlayers()` para acumular jugadores de múltiples capturas sin duplicados tanto en `Mercado` como en cada `Rival`, más botón `×` individual.
9. **Competiciones europeas 2026/27 desactualizadas (Villarreal figuraba como UEL):** verificado el reparto real 2026/27 y centralizado en `CLUB_EUROPE_2026_27` dentro de `engine.js` y `update_data.mjs`.
10. **Auditoría Impeccable (`detect`):** resueltos 15 hallazgos iniciales (`undersized-ui-text`, `Space Grotesk` sustituido por `Archivo`, `dark-glow`, `nested-cards` y `flat-type-hierarchy`), cerrando con **0 hallazgos**.

---

## 4. Punto actual y posibles siguientes pasos

La PWA está **100 % operativa en producción (`v=14`)** con datos reales diarios, motor estadístico determinista y lectura OCR local gratuita. Si se retoma en otra conversación, las mejoras opcionales pendientes son:

* **Desplegar el Worker OCR en Cloudflare (`worker/ocr-proxy.js`):** para usar Gemini Vision en capturas difíciles si `Tesseract.js` falla con alguna tipografía en pantalla.
* **Clasificación `1..20` en vivo en `update_data.mjs`:** para calcular automáticamente `fixtureDiff` (1–5) según la posición real del rival de la jornada.
* **Soporte de `PRODUCT.md` / `DESIGN.md`:** ambos documentos de Impeccable están actualizados en la raíz del proyecto para mantener coherencia visual en futuros cambios.
