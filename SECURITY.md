# Política de Seguridad y Privacidad — Escudo Digital EC (ONYXGROUP)

## 1. Principio rector: Privacidad por diseño

**Escudo Digital EC** está construido como una aplicación estática 100% auditable en el navegador. El análisis heurístico de mensajes SMS, correos, textos de WhatsApp y enlaces se ejecuta **exclusivamente en memoria local** dentro del dispositivo del usuario.

### Qué datos NO se recopilan ni se transmiten nunca
- **Nunca** se envía el texto completo del mensaje pegado a ningún servidor de ONYXGROUP ni de terceros.
- **Nunca** se envían rutas de URL, parámetros de consulta (`?token=...`), fragmentos (`#`), números de cédula, códigos OTP ni datos personales.
- **Cero** analíticas de terceros, píxeles de seguimiento, cookies publicitarias ni fuentes externas (Google Fonts / CDNs).
- **Nunca** se realiza una petición HTTP hacia el sitio sospechoso pegado por el usuario (el navegador no "visita" ni pre-carga el enlace).
- **Lectura en voz alta 100% local:** el Modo Sencillo utiliza exclusivamente `window.speechSynthesis` del sistema operativo/navegador; ningún texto ni audio se envía a servicios TTS externos.

### Qué se guarda únicamente en tu navegador (`localStorage`)
| Clave | Contenido | Control del usuario |
| --- | --- | --- |
| `onyx_escudo_history_v1` | Hasta 5 entradas con fecha, **dominio desarmado** (`ejemplo[.]xyz`), puntaje y nivel. Jamás guarda el texto del mensaje. | Botón **Borrar historial** en la Pestaña 01. |
| `onyx_escudo_checklist_v1` | Estado booleano (`true`/`false`) de los ítems marcados en el Plan Anti-Suplantación. | Botón **Reiniciar** en la Pestaña 03. |
| `onyx_escudo_family_v1` / `onyx_escudo_text_scale_v1` | Preferencia de tamaño de letra (`normal` / `large` / `xlarge`). | Controles de tamaño de letra / `A+ Familia`. |
| `onyx_escudo_app_mode_v1` / `onyx_escudo_contrast_v1` | Preferencia de modo (`easy` / `technical`) y alto contraste invertido (`21:1`). | Selector superior **Modo Sencillo (Voz)** / **Fondo oscuro**. |

### Consultas de red opcionales (solo bajo acción explícita del usuario)
Si y solo si el usuario pulsa el botón **Consultar DNS (DoH) y antigüedad (RDAP)** en la Pestaña 01:
1. Se valida que el objetivo sea un nombre de dominio público válido (se bloquean IPs directas, `localhost` y sufijos `.local` / `.internal`).
2. Se envía **únicamente el nombre de dominio** a:
   - `https://cloudflare-dns.com/dns-query` (respaldo: `https://dns.google/resolve`)
   - `https://rdap.registry.ec/domain/<dominio>` (para `.ec`) o `https://rdap.org/domain/<dominio>`
3. La política `Content-Security-Policy` (`public/_headers`) restringe `connect-src` exclusivamente a esos cuatro orígenes públicos y `'self'`.

---

## 2. Modelo de amenaza y mitigaciones implementadas

| Amenaza | Mitigación en Escudo Digital EC |
| --- | --- |
| **XSS reflejado o basado en DOM** al pegar mensajes maliciosos (`<script>`, `onerror=`, `javascript:`) | Uso estricto de `src/js/safe_dom.js` (`createElement` + `textContent`). Cero `innerHTML`, `outerHTML` ni `insertAdjacentHTML`. CSP sin `'unsafe-inline'` ni `'unsafe-eval'`. |
| **Clic accidental sobre enlace de phishing** | Las URLs jamás se renderizan como `<a href>` clicables; se muestran desarmadas (`hxxps://`, `[.]`) tanto en pantalla como en la tarjeta PNG exportada. |
| **Homógrafos IDN y suplantación visual** | Detección de punycode (`xn--`), caracteres no ASCII y scripts mezclados (cirílico, griego, caracteres invisibles Unicode) + distancia de Levenshtein contra entidades de Ecuador. |
| **Clickjacking / MIME sniffing / Referrer leaks** | Cabeceras en `public/_headers`: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `HSTS`. |
| **Abuso de consulta de red local (SSRF del cliente)** | `validatePublicDomain()` rechaza IPs, `localhost` y dominios internos; timeouts estrictos vía `AbortController`. |

---

## 3. Política de divulgación responsable

Si encuentras una vulnerabilidad de seguridad, un fallo de XSS, un problema de privacidad o un falso negativo crítico en las reglas heurísticas para Ecuador:

1. **No publiques** exploits activos contra servicios de terceros.
2. Envía un reporte claro con pasos de reproducción y versión de `scam_rules_ec.json` al canal de seguridad de **ONYXGROUP** (`security@onyxgroup.ec` o mediante un *Security Advisory* privado en el repositorio de GitHub).
3. Incluye muestras de phishing **desarmadas** (`hxxps://dominio[.]xyz`) y sin datos personales reales de víctimas.
4. Responderemos con acuse de recibo en un plazo objetivo de 72 horas y publicaremos el parche con reconocimiento si el informante lo autoriza.
