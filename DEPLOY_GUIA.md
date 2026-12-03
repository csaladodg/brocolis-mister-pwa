# Cómo publicar tu PWA para usarla en el móvil con el ordenador apagado

## 1. Subir la carpeta a GitHub
1. Crea un repositorio privado o público en GitHub (ej. `brocolis-mister-pwa`).
2. Sube todo el contenido de esta carpeta.
3. El flujo automático `.github/workflows/daily-update.yml` se ejecutará cada mañana a las **06:30 CET** para actualizar `datos_liga.json` sin que enciendas el ordenador.

## 2. Publicar la PWA en Cloudflare Pages (0 €/mes)
1. Entra en [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Selecciona tu repositorio `brocolis-mister-pwa` y deja el comando de build vacío (es HTML/JS estático).
3. En **Zero Trust → Access**, añade una regla con tu único correo para que nadie más pueda abrir tu URL.
4. Abre la URL en el navegador de tu móvil y pulsa **"Añadir a pantalla de inicio"**.

## 3. Activar lectura automática de capturas (Opcional, 0 €/mes)
1. En la carpeta `worker/`, ejecuta `npx wrangler deploy` y luego `npx wrangler secret put GEMINI_API_KEY`.
2. Copia la URL de tu Worker (`https://brocolis-ocr-proxy.<tu-usuario>.workers.dev`) y pégala en la pestaña **Liga** de tu app.
