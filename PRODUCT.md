# PRODUCT.md — Brócolis Mister Copilot (PWA)

## 1. Propósito del Producto
Aplicación web progresiva (PWA) personal y móvil para **Carlos** (diseñador gráfico, usuario no programador) enfocada en tomar decisiones diarias en **Mister Fantasy** bajo el reglamento exacto de **Brócolis La Liga**.

## 2. Reglas Oficiales de la Liga (Brócolis La Liga)
- **Sistema de puntuación:** SofaScore (conversión oficial de Mister de nota 0–10 a puntos).
- **Límite de plantilla:** Máximo 16 jugadores.
- **Límite de deuda / techo de puja:** Saldo disponible + 25 % del valor total del equipo.
- **Mercado:** Ciclo Muy Intenso (20 jugadores, retención 24 h).
- **Cláusulas:** Protección 24 h, máximo 1 pagada y 1 recibida al día, cierre 24 h antes de la jornada.
- **Primas económicas:** 20.000 €/punto, 80.000 €/gol, 200.000 €/11 ideal.
- **Capitán Leyenda:** Blindado ante cláusulas y con multiplicador (ej. `x1.5`).

## 3. Modo de Superficie y Usuarios
- **Modo Impeccable:** `Operate` (herramienta táctica diaria de alta legibilidad en móvil con una mano).
- **Plataforma:** Web / PWA móvil-first (`390px` viewport base, adaptable a escritorio).
- **Rutina:**
  1. **Mañana (60 s):** Revisar saldo real, techo de puja, alertas de lesiones y oportunidades de mercado.
  2. **Previa de jornada (60 s):** Editar el 11 titular jugador a jugador en el campo táctico, resolver dudas médicas con el banquillo y simular fichajes antes de pujar.

## 4. Vistas Principales
1. **Equipo:** Campo táctico interactivo editable 1 a 1, selector de formación, media por líneas, riesgo de suplencias, varita `MagIA` y cajón inferior de sustitución/simulación.
2. **Mercado:** Lista del ciclo diario con tendencia 24 h, % titularidad, puja recomendada con motivo explícito y simulación directa en el 11.
3. **Noticias:** Feed oscuro filtrado para jugadores propios, objetivos de mercado y rivales.
4. **Liga:** Rivales con saldo estimado, cláusulas disponibles, reglas de Brócolis La Liga y respaldo local JSON.
