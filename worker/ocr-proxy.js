/**
 * Cloudflare Worker BFF para lectura segura de capturas de pantalla (OCR / Visión).
 * La clave GEMINI_API_KEY vive únicamente en los secretos del Worker.
 * Las imágenes se procesan en memoria y nunca se almacenan.
 */
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || '*';
    const corsHeaders = {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return Response.json({ error: 'Método no permitido' }, { status: 405, headers: corsHeaders });
    }

    if (!env.GEMINI_API_KEY) {
      return Response.json({ error: 'GEMINI_API_KEY no configurada en el Worker' }, { status: 500, headers: corsHeaders });
    }

    try {
      const formData = await request.formData();
      const file = formData.get('image');
      const mode = String(formData.get('mode') || 'market');

      if (!file || typeof file === 'string') {
        return Response.json({ error: 'Falta la imagen' }, { status: 400, headers: corsHeaders });
      }
      if (!ALLOWED_MIME.has(file.type)) {
        return Response.json({ error: 'Formato no permitido (solo PNG, JPEG o WebP)' }, { status: 400, headers: corsHeaders });
      }
      if (file.size > MAX_BYTES) {
        return Response.json({ error: 'La imagen supera el límite de 5 MB' }, { status: 400, headers: corsHeaders });
      }

      const bytes = await file.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(bytes)));

      const prompt =
        mode === 'rivals'
          ? 'Extrae de esta captura de Mister Fantasy una lista JSON con los rivales y sus saldos o fichajes: {"items":[{"name":"Nombre","value":1000000,"team":"Rival"}]}. Responde SOLO JSON válido.'
          : 'Extrae de esta captura del mercado de Mister Fantasy una lista JSON de jugadores con su nombre abreviado, club si aparece y precio en euros: {"players":[{"name":"T. Kubo","value":9800000}]}. Responde SOLO JSON válido.';

      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inline_data: { mime_type: file.type, data: base64 } },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );

      if (!apiRes.ok) {
        return Response.json({ error: `Error en proveedor de visión (${apiRes.status})` }, { status: 502, headers: corsHeaders });
      }

      const data = await apiRes.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(rawText);

      return Response.json(parsed, { status: 200, headers: corsHeaders });
    } catch (err) {
      return Response.json({ error: 'Error procesando la captura' }, { status: 500, headers: corsHeaders });
    }
  },
};
