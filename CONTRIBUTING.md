# Guía para Colaboradores — Escudo Digital Ecuador (ONYXGROUP)

Gracias por sumarte a proteger a los ciudadanos en Ecuador. Este proyecto está organizado en **3 capas claras** para que puedas aportar según tu perfil, con reglas estrictas de privacidad y auditoría.

---

## Principios no negociables
1. **Privacidad total:** ningún mensaje, foto de cédula, número de teléfono ni dato personal de un ciudadano puede enviarse a servidores de analítica ni guardarse en logs.
2. **Cero `innerHTML` con entrada de usuario:** toda manipulación del DOM pasa por `src/js/safe_dom.js` (`createElement` + `textContent`).
3. **Accesibilidad real:** cualquier mejora en la interfaz debe seguir siendo usable por adultos mayores, personas con baja visión o baja alfabetización (lenguaje claro, alto contraste y compatibilidad con lectores de pantalla).
4. **Identidad ONYXGROUP:** usar siempre el logotipo oficial en `public/assets/` (jamás placeholders ni SVGs improvisados).

---

## Cómo contribuir según tu perfil

### 1. Comunidad, comunicación y validación (sin programar)
- Reportar nuevas campañas de estafa en Ecuador **desarmando siempre el enlace** (`hxxps://ejemplo[.]xyz`) y sin incluir datos personales de víctimas.
- Proponer actualizaciones a `public/data/official_domains_ec.json` (nuevos comunicados oficiales o canales verificados).
- Ayudar con traducciones y locuciones cortas en **Español Ecuatoriano** y **Kichwa**.

### 2. Desarrollo Frontend / Accesibilidad
- Entorno local:
  ```bash
  npm install
  npm run dev
  ```
- Antes de abrir un Pull Request, verifica obligatoriamente:
  ```bash
  npm test
  npm run build
  ```

### 3. Ingeniería en Sistemas / Backend (Fase 2)
Consulta el contrato completo en [`api/README.md`](api/README.md) y la hoja de ruta en [`ROADMAP.md`](ROADMAP.md). Las prioridades técnicas de mayor impacto país son:
1. Implementar `escudo-api` (`POST /v1/check`, `GET /health`) en **Cloudflare Workers (Hono)** o **Rust (Axum)** compartiendo exactamente `public/data/scam_rules_ec.json`.
2. Conectar un **Bot de WhatsApp / Telegram** sin retención de mensajes (respuesta inmediata + nota de voz).
3. Implementar caché server-side para RDAP (`.ec` y genéricos) evitando bloqueos CORS en navegadores móviles.
