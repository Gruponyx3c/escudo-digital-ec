# Hoja de Ruta — Escudo Digital Ecuador (by ONYXGROUP)

Misión: ofrecer una herramienta **gratuita, privada por diseño, auditable y comprensible para los 17 millones de personas en Ecuador**, desde adultos mayores con conectividad limitada hasta equipos técnicos y Delegados de Protección de Datos (LOPDP 2026).

---

## Fase 1 — Base Ciudadana y Técnica (Completada)
- [x] Arquitectura modular sin frameworks pesados (`HTML5 + CSS3 + ES Modules + Vite`).
- [x] Identidad tipográfica **Latitud 0 · Mitad del Mundo** (`00°00'00" S · 78°27'21" W`) + **Obsidiana 21:1 WCAG AAA**.
- [x] Motor heurístico local (`src/js/analyzer.js`) con reglas versionadas para Ecuador (`public/data/scam_rules_ec.json` y `official_domains_ec.json`).
- [x] Veredicto ciudadano sin jerga + **voz local en español** (`window.speechSynthesis`).
- [x] **Modo Pánico SÍ/NO** (Estación 02) para frenar estafas por llamada o chat sin enlace.
- [x] **PWA Offline («Modo Cero Megas»)** (`public/sw.js`) y **Web Share Target** (`public/manifest.webmanifest`) para compartir directo desde WhatsApp.
- [x] Calculadora de plazos Art. 43 LOPDP 2026, generador de borradores y pruebas unitarias (`npm test`).

---

## Fase 2 — Escalado País (Espacio abierto para Ingeniero en Sistemas + Comunidad)
- [ ] **Bot oficial de WhatsApp y Telegram (`escudo-api`):** reenvío directo de mensajes sospechosos con respuesta en texto corto + **nota de voz**, sin almacenar mensajes ni teléfonos (`api/README.md`).
- [ ] **API desacoplada `POST /v1/check`** en Cloudflare Workers (Hono) o Rust (Axum) con caché RDAP/DNS sin restricciones CORS y protección anti-SSRF.
- [ ] **OCR 100% local en el dispositivo (WebAssembly):** subir captura de pantalla de WhatsApp/SMS y extraer texto sin enviar la imagen a ningún servidor.
- [ ] **Audios humanos en Español Ecuatoriano y Kichwa:** 3 locuciones cortas grabadas por colaboradores para teléfonos sin buen motor de voz.
- [ ] **Canal moderado de reporte anónimo ciudadano:** limpieza automática de PII (cédulas, nombres, teléfonos) en el cliente antes de proponer nuevos dominios para el Radar Semanal de Ecuador.
