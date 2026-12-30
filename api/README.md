# Escudo API (Fase 2 — Scaffold Desacoplado)

Especificación de contrato y arquitectura para escalar el motor local de **Escudo Digital EC** hacia una API opcional (`escudo-api`) enfocada en consultas server-side donde el navegador tiene restricciones CORS (por ejemplo, RDAP de registradores sin CORS, DNS múltiple o listas comunitarias de phishing).

> **Principio de privacidad no negociable:** el frontend **nunca** debe enviar el cuerpo completo del mensaje del usuario a la API. El cliente solo extrae y envía el **dominio normalizado** (o la URL únicamente si el usuario opta por análisis extendido) y la API **no persiste mensajes ni direcciones IP en texto plano**.

---

## Arquitectura recomendada

```text
escudo-api/
├── src/
│   ├── main.(rs|ts)           # Arranque, CORS estricto, headers y límite de body (<= 4 KB)
│   ├── routes/
│   │   ├── health.(rs|ts)     # GET /health
│   │   └── check.(rs|ts)      # POST /v1/check
│   ├── security/
│   │   ├── url_sanitizer      # Normalización ASCII/punycode, bloqueo anti-SSRF (RFC 1918/4193/loopback)
│   │   └── rate_limit         # Cuota por IP con hash efímero (ej. 30 req/min)
│   ├── checks/
│   │   ├── heuristics_ec      # Mismas reglas versionadas de scam_rules_ec.json
│   │   ├── rdap               # Antigüedad del dominio (rdap.registry.ec / rdap.org) con timeout 3s
│   │   └── doh                # Verificación DNS (A, AAAA, MX, TXT/SPF) con caché TTL
│   ├── scoring                # Puntaje unificado 0-100 y clasificación en español
│   └── cache                  # Caché por dominio (KV / Redis / in-memory LRU, TTL 15 min)
└── data/
    ├── official_domains_ec.json
    └── scam_rules_ec.json
```

### Stacks recomendados
- **Cloudflare Workers + Hono (TypeScript):** latencia mínima desde Ecuador, caché edge integrada, despliegue directo junto a Cloudflare Pages.
- **Rust + Axum + Tokio:** alto rendimiento, memoria acotada, validación estricta de tipos y binario único auditable.

---

## Contrato OpenAPI 3.1 (resumen)

### `GET /health`

```json
{
  "status": "ok",
  "rules_version": "2026.12.28",
  "timestamp": "2026-12-28T15:00:00Z"
}
```

### `POST /v1/check`

**Cabeceras requeridas:**
- `Content-Type: application/json`
- Límite de payload: `4096` bytes.

**Request:**
```json
{
  "domain": "registro-civil-actualizacion.xyz",
  "checks": ["heuristics_ec", "doh", "rdap"]
}
```

**Response `200 OK`:**
```json
{
  "domain": "registro-civil-actualizacion.xyz",
  "defanged_domain": "registro-civil-actualizacion[.]xyz",
  "risk_score": 85,
  "risk_level": "critico",
  "summary": "Alta probabilidad de estafa o suplantación. No abras el enlace ni compartas ningún dato.",
  "signals": [
    {
      "code": "HIGH_ABUSE_TLD",
      "points": 20,
      "detail": "Terminación de dominio de alto abuso en estafas (.xyz)."
    },
    {
      "code": "RDAP_NEW_DOMAIN",
      "points": 25,
      "detail": "Dominio registrado hace menos de 30 días."
    }
  ],
  "rules_version": "2026.12.28",
  "sources": {
    "heuristics_ec": "ok",
    "local_feeds": "ok",
    "doh": "ok",
    "rdap": "ok"
  },
  "checked_at": "2026-12-28T15:00:00.000Z"
}
```

**Códigos de error:**
- `400 Bad Request`: dominio inválido, IP privada o sufijo reservado (`.local`, `.internal`).
- `413 Payload Too Large`: cuerpo superior a 4 KB.
- `429 Too Many Requests`: límite de tasa excedido (`Retry-After` incluido).

---

## Controles de seguridad obligatorios (anti-SSRF)

1. Rechazar direcciones IP literales (IPv4/IPv6), `localhost`, `.local`, `.internal` y rangos privados (`10.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`, `fc00::/7`).
2. **Nunca** realizar peticiones HTTP directas hacia el dominio sospechoso (no hacer scraping ni seguir redirecciones hacia el sitio de phishing). Consultar únicamente resolutores DoH y endpoints RDAP en lista blanca.
3. Aplicar timeouts estrictos (`<= 3500 ms`) y límites de tamaño de respuesta RDAP/DoH (`<= 64 KB`).
4. No registrar el contenido de las consultas en logs persistentes; únicamente métricas agregadas anónimas (latencia, códigos HTTP).
