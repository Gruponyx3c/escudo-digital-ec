/**
 * Verificación opcional por nombre de dominio únicamente (DoH + RDAP).
 * Privacidad por diseño: jamás envía el texto del mensaje, rutas ni query strings.
 * Incluye validación estricta anti-SSRF local, timeouts con AbortController y respaldos.
 */

import { isIpAddress } from "./analyzer.js";

const PUBLIC_HOSTNAME_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const BLOCKED_SUFFIXES = [".local", ".localhost", ".internal", ".lan", ".home.arpa", ".test", ".invalid"];

/**
 * Valida que el objetivo sea un dominio público consultable (no IP, no intranet).
 */
export function validatePublicDomain(hostname) {
  const clean = String(hostname || "").trim().toLowerCase().replace(/\.$/, "");
  if (!clean || clean === "sin-url" || clean === "esquema-no-web") {
    return { valid: false, reason: "No hay un nombre de dominio válido para consultar." };
  }
  if (isIpAddress(clean)) {
    return { valid: false, reason: "Es una dirección IP directa; no aplica consulta DNS/RDAP de dominio." };
  }
  if (clean === "localhost" || BLOCKED_SUFFIXES.some((s) => clean.endsWith(s))) {
    return { valid: false, reason: "Dominio local o reservado; consulta bloqueada por seguridad." };
  }
  if (!PUBLIC_HOSTNAME_RE.test(clean)) {
    return { valid: false, reason: "Formato de dominio no válido para consulta pública." };
  }
  return { valid: true, domain: clean };
}

/**
 * Extrae el dominio registrable aproximado para consultas RDAP
 * (considerando sufijos de segundo nivel de Ecuador como .gob.ec / .com.ec).
 */
export function getRegistrableDomain(hostname) {
  const parts = String(hostname || "").toLowerCase().split(".").filter(Boolean);
  if (parts.length <= 2) return hostname.toLowerCase();
  const ecSecondLevels = new Set(["gob", "mil", "com", "net", "org", "edu", "fin", "med", "info", "pro"]);
  if (parts[parts.length - 1] === "ec" && ecSecondLevels.has(parts[parts.length - 2]) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return parts.slice(-2).join(".");
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 5000, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetchImpl(url, { ...options, signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Consulta DNS sobre HTTPS (Cloudflare 1.1.1.1 con respaldo en Google DNS).
 */
export async function checkDnsDoh(hostname, { timeoutMs = 5000, fetchImpl = fetch } = {}) {
  const check = validatePublicDomain(hostname);
  if (!check.valid) {
    return { status: "skipped", provider: null, message: check.reason, records: [] };
  }

  const domain = check.domain;
  const providers = [
    {
      name: "Cloudflare DoH (1.1.1.1)",
      url: `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=A`
    },
    {
      name: "Google DoH (dns.google)",
      url: `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`
    }
  ];

  for (const provider of providers) {
    try {
      const data = await fetchJsonWithTimeout(
        provider.url,
        { headers: { Accept: "application/dns-json" } },
        timeoutMs,
        fetchImpl
      );
      if (data.Status === 3) {
        return {
          status: "ok",
          exists: false,
          provider: provider.name,
          records: [],
          message: "NXDOMAIN — el dominio no existe actualmente en DNS."
        };
      }
      const answers = Array.isArray(data.Answer) ? data.Answer : [];
      if (answers.length > 0) {
        return {
          status: "ok",
          exists: true,
          provider: provider.name,
          records: answers.map((a) => a.data).filter(Boolean),
          message: `Resuelve en DNS (${answers.length} registro(s) A activos).`
        };
      }
      return {
        status: "ok",
        exists: true,
        provider: provider.name,
        records: [],
        message: `Sin registros A activos (Status DNS ${data.Status}).`
      };
    } catch {
      // Intenta el proveedor de respaldo
    }
  }

  return {
    status: "error",
    provider: null,
    records: [],
    message: "No se pudo consultar DNS público (timeout, sin conexión o bloqueo de red)."
  };
}

/**
 * Consulta pública RDAP para conocer fecha de creación / antigüedad del dominio.
 */
export async function checkRdap(hostname, { timeoutMs = 5500, fetchImpl = fetch, now = new Date() } = {}) {
  const check = validatePublicDomain(hostname);
  if (!check.valid) {
    return { status: "skipped", provider: null, message: check.reason };
  }

  const domain = getRegistrableDomain(check.domain);
  const endpoints = domain.endsWith(".ec")
    ? [
        { name: "NIC.EC RDAP", url: `https://rdap.registry.ec/domain/${encodeURIComponent(domain)}` },
        { name: "rdap.org", url: `https://rdap.org/domain/${encodeURIComponent(domain)}` }
      ]
    : [{ name: "rdap.org", url: `https://rdap.org/domain/${encodeURIComponent(domain)}` }];

  for (const ep of endpoints) {
    try {
      const data = await fetchJsonWithTimeout(
        ep.url,
        { headers: { Accept: "application/rdap+json, application/json" } },
        timeoutMs,
        fetchImpl
      );
      const events = Array.isArray(data.events) ? data.events : [];
      const regEvent = events.find((e) => e.eventAction === "registration");
      const createdIso = regEvent?.eventDate || null;
      let ageDays = null;
      let ageNote = "Fecha de registro no publicada por el registrador.";

      if (createdIso) {
        const createdDate = new Date(createdIso);
        if (!Number.isNaN(createdDate.getTime())) {
          ageDays = Math.max(0, Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)));
          const formatted = createdDate.toLocaleDateString("es-EC", { dateStyle: "medium" });
          if (ageDays < 30) {
            ageNote = `Registrado el ${formatted} (${ageDays} días — dominio muy reciente, alerta alta).`;
          } else if (ageDays < 90) {
            ageNote = `Registrado el ${formatted} (${ageDays} días — dominio reciente, verificar).`;
          } else {
            ageNote = `Registrado el ${formatted} (${ageDays} días de antigüedad).`;
          }
        }
      }

      const statuses = Array.isArray(data.status) ? data.status.join(", ") : "sin estado reportado";
      return {
        status: "ok",
        provider: ep.name,
        domain,
        createdAt: createdIso,
        ageDays,
        statuses,
        message: `${ageNote} Estado: ${statuses}.`
      };
    } catch {
      // Intenta respaldo si existe
    }
  }

  return {
    status: "error",
    provider: null,
    domain,
    message: "No se pudo consultar RDAP desde el navegador (posible restricción CORS del registrador o timeout). Puedes consultarlo manualmente en rdap.registry.ec o rdap.org."
  };
}

/**
 * Ejecuta DoH y RDAP en paralelo para un dominio ya validado.
 */
export async function runDomainChecks(hostname, options = {}) {
  const [doh, rdap] = await Promise.all([
    checkDnsDoh(hostname, options),
    checkRdap(hostname, options)
  ]);
  return { doh, rdap };
}
