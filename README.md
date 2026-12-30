# Escudo Digital Ecuador — Latitud 0 (`by ONYXGROUP`)

> **00°00'00" S · 78°27'21" W · Mitad del Mundo · Ecuador**
> Plataforma web ciudadana, privada por diseño, auditable y sin frameworks pesados para defender a los 17 millones de ecuatorianos contra estafas digitales, suplantación de identidad y fugas de datos personales.

---

## Arquitectura en 5 Estaciones Ecuatoriales

1. **Estación 01 · Verificar (`Antes`)**
   - Motor heurístico local anti-phishing para Ecuador (`.gob.ec`, homógrafos/punycode `xn--`, typosquatting, acortadores, IP directas, esquemas peligrosos, ingeniería social).
   - **Detector de suplantación de correos remitentes** (`@gmail`/`@hotmail` haciéndose pasar por bancos o entidades públicas).
   - **Escudo automático de Datos Personales (PII):** detecta y enmascara cédulas, RUC, celulares `09...`/`+593` y tarjetas Luhn antes de compartir alertas por WhatsApp.
   - Consulta opcional de dominio (**DoH + RDAP**) y generador local de **Tarjeta PNG para WhatsApp** con el logotipo oficial de ONYXGROUP.
2. **Estación 02 · Ya caí / Pánico (`Durante y Después`)**
   - **Protocolo «Ya caí» (Primeros 15 minutos):** plan de contención priorizado según lo entregado (OTP, banca, cédula, transferencia o `.apk`) + borrador editable de **Constancia de Hechos** para banco, Fiscalía y SPDP.
   - **Modo Pánico SÍ / NO:** guía de 3 preguntas en vivo con voz en español para frenar estafas telefónicas en curso.
3. **Estación 03 · Fugas de Datos (`XON + HIBP + Canary`)**
   - **Rastreo por correo (opt-in):** consulta a la API pública open-source de **XposedOrNot** para mostrar en qué plataforma y año se expuso un correo, qué datos se filtraron y qué cambiar primero.
   - **Contraseña filtrada con `k-Anonymity` real:** calcula `SHA-1` en el navegador, envía únicamente los primeros 5 caracteres a **Have I Been Pwned** (`Add-Padding: true`) y compara localmente los 35 restantes. La contraseña jamás sale del dispositivo.
   - **Correo Trampa (`+alias`) para fugas locales en Ecuador:** bitácora local en `localStorage` y generador automático de **Reclamo Formal de Derechos ARCO / Denuncia SPDP (LOPDP Ecuador)**.
4. **Estación 04 · Forense y Portales `.gob.ec`**
   - **Validador matemático de Cédula y RUC del Ecuador** (Módulo 10 y Módulo 11, 24 provincias + exterior).
   - **Inspector binario local de comprobantes (JPEG/PNG):** busca firmas de Photoshop, Canva, PicsArt, GIMP o fechas EXIF en memoria local.
   - **Escáner seguro de códigos QR (Anti-Quishing)** sin abrir enlaces.
   - **Directorio oficial `.gob.ec`** y **Plan ciudadano anti-suplantación (11 pasos)**.
5. **Estación 05 · Escuela y LOPDP 2026**
   - Entrenador interactivo **«¿Caerías?»** con 5 casos reales de estafas en Ecuador.
   - Generador de **Cartel Preventivo A4 imprimible (`1240×1754` PNG)** personalizable para hogares y comercios.
   - **Calculadora de plazos LOPDP 2026 (Art. 43)**, contador de adecuación biométrica y feeds JSON auditables.

---

## Principios de Seguridad, Privacidad y Accesibilidad

- **Cero telemetría y cero almacenamiento en servidores propios.**
- **XSS-safe por diseño:** cero `innerHTML`, cero `outerHTML`, cero `insertAdjacentHTML`, cero `document.write` y cero estilos o scripts inline (`src/js/safe_dom.js`).
- **CSP estricta** en [`public/_headers`](public/_headers) con `connect-src` limitado exclusivamente a DoH, RDAP, `api.xposedornot.com` y `api.pwnedpasswords.com` (todos bajo acción explícita del usuario).
- **Accesibilidad inclusiva:** tipografía pura sin emojis, síntesis de voz local en español (`Web Speech API`), modo letra grande (`A+`), modo **Obsidiana 21:1 (WCAG AAA)** y soporte offline PWA (`public/sw.js`).
- **Logotipo oficial ONYXGROUP:** se utiliza únicamente la imagen real procesada (`public/assets/owl-dark.png` / `owl-light.png`) generada desde `scripts/99041.png` mediante `npm run prepare-logo`. Para sustituirlo por vectores oficiales, reemplaza las rutas en `index.html` y `src/js/card_canvas.js` por `onyxgroup-owl-black.svg` / `onyxgroup-owl-white.svg`.

---

## Instalación y Desarrollo Local

Requisitos: **Node.js >= 20** (y Python 3 + Pillow solo si regeneras los PNG del logo).

```bash
npm install
npm test
npm run dev
```

Compilar para producción:

```bash
npm run build
npm run preview
```

---

## Estructura del Proyecto

```text
escudo-digital-ec/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── workflows/               # CI (tests + auditoría XSS/CSP) y despliegue GitHub Pages
├── index.html                   # 5 Estaciones Latitud 0 · Mitad del Mundo
├── public/
│   ├── assets/                  # Logos oficiales reales ONYXGROUP y favicons
│   ├── data/                    # official_domains_ec.json y scam_rules_ec.json
│   ├── manifest.webmanifest     # PWA instalable + Web Share Target (WhatsApp)
│   ├── sw.js                    # Service Worker offline («Modo Cero Megas»)
│   └── _headers                 # Cabeceras de seguridad (CSP, HSTS, Permissions-Policy)
├── src/
│   ├── css/                     # tokens.css y app.css
│   └── js/
│       ├── main.js              # Orquestador de las 5 estaciones
│       ├── analyzer.js          # Motor anti-estafas + suplantación de correos
│       ├── breach_tracker.js    # Estación 03: XON + HIBP k-Anonymity + Canary SPDP
│       ├── emergency_plan.js    # Estación 02: Protocolo «Ya caí» + Modo Pánico
│       ├── forensics.js         # Estación 04: Cédula/RUC, Comprobantes EXIF/PNG y QR
│       ├── ec_id_validator.js   # Algoritmo Módulo 10/11 + Escudo PII (Luhn/teléfonos)
│       ├── citizen_school.js    # Estación 05: Quiz 5 casos + Cartel A4 Canvas
│       ├── domain_check.js      # DoH + RDAP opcional con protección anti-SSRF
│       ├── card_canvas.js       # Tarjeta PNG WhatsApp con logo real ONYXGROUP
│       ├── checklist.js         # Plan anti-suplantación persistente
│       ├── lopdp_calc.js        # Calculadora LOPDP 2026 y borradores
│       ├── easy_mode.js         # Traducción a lenguaje cotidiano y voz local
│       └── safe_dom.js          # Helpers DOM seguros (cero innerHTML)
├── tests/                       # Suite de pruebas unitarias con node:test
├── api/README.md                # Contrato OpenAPI opcional para Fase 2 (escudo-api)
├── SECURITY.md                  # Modelo de amenaza y divulgación responsable
├── ROADMAP.md                   # Hoja de ruta abierta
└── CONTRIBUTING.md              # Guía para colaboradores e ingenieros
```

---

## Despliegue

- **GitHub Pages (automático):** al subir a `main` en `Gruponyx3c/escudo-digital-ec`, habilita **Settings → Pages → Source: GitHub Actions**. El workflow `.github/workflows/deploy-pages.yml` compila y publica `dist/` automáticamente en `https://gruponyx3c.github.io/escudo-digital-ec/`.
- **Cloudflare Pages / Netlify:** comando de build `npm run build`, directorio de salida `dist`. Respeta automáticamente `public/_headers`.

---

## Licencia

Distribuido bajo licencia **MIT**. Proyecto impulsado por **ONYXGROUP Ecuador** (`Gruponyx3c`).
