# DESIGN.md — Sistema Visual Brócolis Mister Copilot

## 1. Dirección Visual
Estética **Dark Tactical UI** inspirada en el reglamento de **Brócolis La Liga** combinada con la legibilidad operativa de **Mister Fantasy**, **FútbolFantasy** y **Jornada Perfecta**. Sin adornos gratuitos: el color comunica estado deportivo o económico.

## 2. Tokens de Color
- `--bg-canvas`: `#0a0e17` (fondo principal)
- `--bg-surface`: `#121927` (superficies elevadas, barra superior, navegación)
- `--bg-surface-alt`: `#182235` (tarjetas de jugador, inputs, botones secundarios)
- `--bg-pitch`: `#103b28` / `#0c2f20` (césped táctico de alto contraste con líneas `rgba(255,255,255,0.14)`)
- `--border-subtle`: `rgba(255, 255, 255, 0.09)`
- `--text-primary`: `#f3f6fc`
- `--text-secondary`: `#9aa8c2`
- `--accent-green`: `#00ff88` (titularidad alta, subida de mercado, acción principal)
- `--accent-cyan`: `#00e5ff` (información táctica, simulación)
- `--accent-gold`: `#ffb703` (duda médica, apercibido, Capitán Leyenda, cláusulas)
- `--accent-red`: `#ff3366` (baja, deuda excedida, bajada de valor)

## 3. Tipografía
- **UI y cuerpo:** `Outfit`, sans-serif (14–16 px base, escala fija 1.125–1.2).
- **Datos, puntos y economía:** `Archivo`, sans-serif con `font-variant-numeric: tabular-nums`.

## 4. Reglas de Componentes (Operate Mode)
- Máximo 3 señales visibles por fila de mercado o jugador.
- Iconografía exclusivamente en SVG de trazo uniforme (1.75 px), sin emojis como sistema de iconos.
- Transiciones rápidas (150–200 ms) solo para reflejar cambios de estado.
- Edición 1 a 1 mediante cajón inferior (`bottom sheet` con `position: fixed`) para no recortar contenido ni bloquear con modales pesados.
