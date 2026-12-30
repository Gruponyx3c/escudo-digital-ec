/**
 * Motor heurístico local de detección anti-estafas para Ecuador.
 * Módulo puro (compatible con navegador y Node.js para pruebas unitarias).
 * XSS-safe: nunca devuelve HTML; siempre entrega cadenas planas y URLs desarmadas.
 */

const CONFUSABLE_SCRIPT_RE = /[\u0400-\u04FF\u0370-\u03FF\u200B-\u200F\u202A-\u202E\u2060-\u206F]/;
const DANGEROUS_SCHEME_RE = /\b(?:javascript|data|vbscript):[^\s<>"']+/gi;
const URL_REGEX =
  /(?:(?:https?|hxxps?):\/\/|www\.)[^\s<>"'()]+|(?<![@\p{L}\p{N}._-])(?:[\p{L}\p{N}-]+(?:\.|\[\.\]))+(?:gob(?:\.|\[\.\])ec|mil(?:\.|\[\.\])ec|com(?:\.|\[\.\])ec|fin(?:\.|\[\.\])ec|ec|com|net|org|coop|xyz|top|click|zip|shop|online|site|info|club|lat|buzz|vip|cfd|sbs|icu|ly|co|gd|cc|at|gy)(?:\/[^\s<>"'()]*)?/giu;

export const DEFAULT_OFFICIAL_DOMAINS = {
  official_gov_suffixes: [".gob.ec", ".mil.ec"],
  official_trusted_domains: [
    "spdp.gob.ec",
    "ecucert.gob.ec",
    "registrocivil.gob.ec",
    "sri.gob.ec",
    "iess.gob.ec",
    "ant.gob.ec",
    "fiscalia.gob.ec",
    "equifax.com.ec",
    "rdap.registry.ec",
    "rdap.org",
    "pichincha.com",
    "bancopichincha.com",
    "bancodelpacifico.com",
    "produbanco.com.ec",
    "bancoguayaquil.com",
    "bolivariano.com",
    "bancodelaustro.com",
    "oscus.coop",
    "coopjep.fin.ec"
  ]
};

export const DEFAULT_SCAM_RULES = {
  version: "2026.12.28",
  weights: {
    DANGEROUS_SCHEME: 40,
    URL_SHORTENER: 25,
    RAW_IP_URL: 35,
    URL_AT_TRICK: 30,
    HOMOGRAPH_PUNYCODE: 30,
    HIGH_ABUSE_TLD: 20,
    EXCESSIVE_SUBDOMAINS: 15,
    INSECURE_HTTP: 12,
    UNUSUAL_PORT: 15,
    BRAND_IN_UNOFFICIAL_DOMAIN: 22,
    TYPOSQUATTING: 28,
    FAKE_GOV_PATTERN: 35,
    SPOOFED_FREE_EMAIL: 35,
    NON_GOV_EMAIL_FOR_PUBLIC_ENTITY: 30,
    SENSITIVE_DATA_REQUEST: 30,
    URGENCY_COERCION: 15,
    DECEPTIVE_PROMISE: 20
  },
  thresholds: {
    critico: 75,
    alto: 50,
    precaucion: 25
  },
  public_institutions_keywords: [
    "registro civil",
    "registrocivil",
    "digercic",
    "cedula",
    "cédula",
    "pasaporte",
    "iess",
    "sri",
    "ant",
    "fiscalia",
    "fiscalía",
    "spdp",
    "ecucert",
    "gobierno del ecuador",
    "agencia virtual"
  ],
  brand_keywords: [
    "equifax",
    "pichincha",
    "pacifico",
    "pacífico",
    "produbanco",
    "guayaquil",
    "bolivariano",
    "austro",
    "oscus",
    "jep",
    "icesa"
  ],
  typosquat_targets: [
    "registrocivil",
    "digercic",
    "pichincha",
    "pacifico",
    "produbanco",
    "guayaquil",
    "bolivariano",
    "equifax",
    "spdp",
    "ecucert",
    "iess",
    "fiscalia",
    "oscus",
    "icesa"
  ],
  high_abuse_tlds: [
    ".xyz", ".top", ".click", ".zip", ".shop", ".online",
    ".site", ".info", ".club", ".lat", ".buzz", ".vip",
    ".cfd", ".sbs", ".icu"
  ],
  shorteners: [
    "bit.ly", "tinyurl.com", "cutt.ly", "t.co", "rb.gy",
    "is.gd", "rebrand.ly", "shorturl.at", "tiny.cc", "ow.ly", "short.gy"
  ],
  social_engineering: {
    otp_and_keys: [
      "otp", "token", "clave", "contraseña", "contrasena", "pin", "cvv",
      "codigo de verificacion", "código de verificación",
      "codigo sms", "código sms", "codigo temporal", "código temporal"
    ],
    biometric_and_id: [
      "codigo dactilar", "código dactilar", "foto de cedula", "foto de cédula",
      "selfie", "verificacion facial", "verificación facial",
      "reconocimiento facial", "huella", "biometrico", "biométrico"
    ],
    urgency: [
      "ultimo aviso", "último aviso", "suspension en 24h", "suspensión en 24h",
      "24 horas", "bloqueada", "bloqueado", "embargo", "actualice hoy",
      "urgente", "inmediato", "inmediata", "gano", "ganó", "desactive"
    ],
    deceptive_promises: [
      "limpiar buro", "limpiar buró", "devolucion inmediata", "devolución inmediata",
      "bono", "reembolso", "premio", "credito aprobado sin", "crédito aprobado sin"
    ]
  },
  defensive_phrases: [
    "sin entregar", "no compartas", "nunca compartas",
    "no entregues", "nunca entregues", "no solicitan", "no pide"
  ]
};

/**
 * Desarma una URL o dominio para que no sea clicable en mensajería ni logs.
 */
export function defangUrl(raw) {
  return String(raw || "")
    .replace(/^https:\/\//i, "hxxps://")
    .replace(/^http:\/\//i, "hxxp://")
    .replace(/^javascript:/i, "j[a]vascript:")
    .replace(/^data:/i, "d[a]ta:")
    .replace(/^vbscript:/i, "vb[s]cript:")
    .replace(/\./g, "[.]");
}

/**
 * Normaliza texto a minúsculas sin tildes diacríticas para coincidencia robusta.
 */
export function normalizeText(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Distancia de Levenshtein para detección de typosquatting.
 */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * Determina si un host es una dirección IPv4 o IPv6 literal.
 */
export function isIpAddress(host) {
  const clean = String(host || "").replace(/^\[|\]$/g, "");
  const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
  if (ipv4.test(clean)) {
    return clean.split(".").every((octet) => Number(octet) >= 0 && Number(octet) <= 255);
  }
  const ipv6 = /^[0-9a-f:]+$/i;
  return clean.includes(":") && ipv6.test(clean);
}

/**
 * Extrae URLs (incluyendo variantes desarmadas y esquemas peligrosos) limpiando puntuación final.
 */
export function extractUrls(text) {
  const raw = String(text || "");
  const found = [];

  const dangerous = raw.match(DANGEROUS_SCHEME_RE) || [];
  for (const d of dangerous) {
    found.push(d.replace(/[.,;:!?]+$/, ""));
  }

  const standard = raw.match(URL_REGEX) || [];
  for (const item of standard) {
    const cleaned = item.replace(/[.,;:!?]+$/, "");
    if (cleaned) found.push(cleaned);
  }

  return Array.from(new Set(found));
}

function refangCandidate(raw) {
  return String(raw || "")
    .replace(/^hxxps:\/\//i, "https://")
    .replace(/^hxxp:\/\//i, "http://")
    .replace(/\[\.\]/g, ".");
}

export function parseSafeUrl(raw) {
  const refanged = refangCandidate(raw);
  if (/^(?:javascript|data|vbscript):/i.test(refanged)) {
    return {
      dangerousScheme: refanged.split(":")[0].toLowerCase(),
      parsed: null,
      hasExplicitProtocol: true,
      raw
    };
  }
  const hasExplicitProtocol = /^https?:\/\//i.test(refanged);
  const candidate = hasExplicitProtocol ? refanged : "http://" + refanged;
  try {
    const parsed = new URL(candidate);
    return {
      dangerousScheme: null,
      parsed,
      hasExplicitProtocol,
      raw
    };
  } catch {
    return null;
  }
}

/**
 * Evalúa indicadores de homógrafos (punycode xn--, caracteres no-ASCII o scripts cirílico/griego/invisibles).
 */
export function detectHomograph(rawUrl, hostname) {
  const hasPunycode = String(hostname || "").toLowerCase().includes("xn--");
  const hasNonAscii = /[^\x00-\x7F]/.test(String(rawUrl || ""));
  const hasConfusableScript = CONFUSABLE_SCRIPT_RE.test(String(rawUrl || ""));
  return {
    flagged: hasPunycode || hasNonAscii || hasConfusableScript,
    hasPunycode,
    hasNonAscii,
    hasConfusableScript
  };
}

function evaluateSingleUrl(rawUrl, rules, officialDomains) {
  const weights = { ...DEFAULT_SCAM_RULES.weights, ...(rules.weights || {}) };
  const govSuffixes = officialDomains.official_gov_suffixes || DEFAULT_OFFICIAL_DOMAINS.official_gov_suffixes;
  const trustedDomains = officialDomains.official_trusted_domains || DEFAULT_OFFICIAL_DOMAINS.official_trusted_domains;
  const parsedWrap = parseSafeUrl(rawUrl);
  if (!parsedWrap) return null;

  const urlSignals = [];
  let urlScore = 0;

  const pushSignal = (code, detail, action) => {
    const points = weights[code] ?? 0;
    urlScore += points;
    urlSignals.push({ code, points, detail, action });
  };

  if (parsedWrap.dangerousScheme) {
    pushSignal(
      "DANGEROUS_SCHEME",
      `Se detectó un esquema peligroso (${parsedWrap.dangerousScheme}:) usado para ejecutar código o engañar al navegador.`,
      "No abras ni pegues este enlace en la barra de direcciones."
    );
    return {
      urlScore,
      urlSignals,
      urlInfo: {
        raw: rawUrl,
        defanged: defangUrl(rawUrl),
        protocol: parsedWrap.dangerousScheme,
        host: "esquema-no-web",
        defangedHost: "esquema-no-web",
        punycode: "No aplica",
        tld: "N/A",
        isGov: false,
        subdomains: 0,
        isTrusted: false,
        isIp: false
      }
    };
  }

  const u = parsedWrap.parsed;
  const host = u.hostname.toLowerCase();
  const homograph = detectHomograph(rawUrl, host);
  const isGov = govSuffixes.some((s) => host.endsWith(s));
  const isIp = isIpAddress(host);
  const labels = host.split(".").filter(Boolean);
  const tld = isIp ? "IP" : labels.length >= 2 ? "." + labels[labels.length - 1] : "N/A";
  const baseLabels = host.endsWith(".ec") && labels.length >= 3 ? 3 : 2;
  const subdomains = isIp ? 0 : Math.max(0, labels.length - baseLabels);
  const isShortener = (rules.shorteners || []).includes(host);
  const isTrusted = trustedDomains.some((d) => host === d || host.endsWith("." + d));

  const urlInfo = {
    raw: rawUrl,
    defanged: defangUrl(rawUrl),
    protocol: parsedWrap.hasExplicitProtocol ? u.protocol.replace(":", "") : "no especificado",
    host,
    defangedHost: defangUrl(host),
    punycode: homograph.flagged
      ? homograph.hasConfusableScript
        ? "Sí (scripts mezclados / cirílico o invisible)"
        : "Sí (punycode / caracteres no ASCII)"
      : "No",
    tld,
    isGov,
    subdomains,
    isTrusted,
    isIp
  };

  if (isShortener) {
    pushSignal(
      "URL_SHORTENER",
      `Usa un enlace acortado (${host}) que oculta el destino real.`,
      "No lo abras sin expandir o verificar la fuente oficial."
    );
  }
  if (isIp) {
    pushSignal(
      "RAW_IP_URL",
      "La URL usa una dirección IP directa en lugar de un dominio oficial.",
      "Las entidades públicas y bancos no envían trámites por IP."
    );
  }
  if (u.username || u.password || rawUrl.includes("@")) {
    pushSignal(
      "URL_AT_TRICK",
      "Contiene el símbolo '@' en la URL, técnica usada para disfrazar el dominio real.",
      "Ignora todo lo que está antes del '@'; el sitio real suele ser otro."
    );
  }
  if (homograph.flagged) {
    pushSignal(
      "HOMOGRAPH_PUNYCODE",
      "Se detectaron caracteres no ASCII, scripts mezclados o punycode (posible imitación visual de dominio).",
      "Compara letra por letra con el dominio oficial y escríbelo manualmente."
    );
  }
  if ((rules.high_abuse_tlds || []).includes(tld)) {
    pushSignal(
      "HIGH_ABUSE_TLD",
      `Terminación de dominio de alto abuso en estafas (${tld}).`,
      "Desconfía si ofrece trámites bancarios o estatales."
    );
  }
  if (subdomains >= 4) {
    pushSignal(
      "EXCESSIVE_SUBDOMAINS",
      `Exceso de subdominios (${subdomains}), común para simular marcas.`,
      "Verifica el dominio principal justo antes de la extensión."
    );
  }
  if (parsedWrap.hasExplicitProtocol && u.protocol === "http:") {
    pushSignal(
      "INSECURE_HTTP",
      "Usa protocolo inseguro http:// en lugar de https://.",
      "No ingreses contraseñas ni datos personales."
    );
  }
  if (u.port && u.port !== "80" && u.port !== "443") {
    pushSignal(
      "UNUSUAL_PORT",
      `Usa un puerto no estándar (:${u.port}).`,
      "Los portales oficiales operan en el puerto estándar HTTPS."
    );
  }

  // Typosquatting y uso no oficial de marcas en el host
  if (!isTrusted && !isGov && !isIp) {
    const hostTokens = host.split(/[.-]/).filter((t) => t.length >= 4);
    const seenTargets = new Set();
    for (const token of hostTokens) {
      for (const target of rules.typosquat_targets || []) {
        if (seenTargets.has(target)) continue;
        if (token === target) {
          seenTargets.add(target);
          pushSignal(
            "BRAND_IN_UNOFFICIAL_DOMAIN",
            `El dominio usa el nombre "${target}" fuera de una dirección oficial.`,
            "Ingresa escribiendo manualmente la dirección oficial en tu navegador."
          );
          break;
        }
        const dist = levenshtein(token, target);
        if (dist === 1 || (target.length >= 8 && dist === 2)) {
          seenTargets.add(target);
          pushSignal(
            "TYPOSQUATTING",
            `Posible imitación escrita (typosquatting): "${token}" se parece a "${target}".`,
            "Verifica la ortografía exacta del sitio."
          );
          break;
        }
      }
    }
  }

  return { urlScore, urlSignals, urlInfo };
}

function includesKeyword(normText, keywords) {
  return (keywords || []).some((kw) => {
    const normKw = normalizeText(kw);
    if (!normKw) return false;
    // Palabras cortas (<=3 chars como sri, ant, pin, otp, cvv) requieren límite de palabra para evitar falsos positivos
    if (normKw.length <= 3) {
      const escaped = normKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(normText);
    }
    return normText.includes(normKw);
  });
}

/**
 * Analiza un mensaje o enlace de forma 100% local y determinística.
 */
export function analyzeInput(
  rawText,
  rules = DEFAULT_SCAM_RULES,
  officialDomains = DEFAULT_OFFICIAL_DOMAINS
) {
  const mergedRules = { ...DEFAULT_SCAM_RULES, ...(rules || {}) };
  const mergedDomains = { ...DEFAULT_OFFICIAL_DOMAINS, ...(officialDomains || {}) };
  const weights = { ...DEFAULT_SCAM_RULES.weights, ...(mergedRules.weights || {}) };
  const thresholds = { ...DEFAULT_SCAM_RULES.thresholds, ...(mergedRules.thresholds || {}) };

  const text = String(rawText || "").trim();
  const normText = normalizeText(text);
  const rawUrls = extractUrls(text);

  const signals = [];
  let score = 0;

  const addSignal = (code, detail, action) => {
    const points = weights[code] ?? 0;
    score += points;
    signals.push({ code, points, detail, action });
  };

  // Evaluar todas las URLs extraídas y elegir la de mayor riesgo como principal
  let primaryUrlEval = null;
  for (const candidate of rawUrls) {
    const ev = evaluateSingleUrl(candidate, mergedRules, mergedDomains);
    if (!ev) continue;
    if (!primaryUrlEval || ev.urlScore > primaryUrlEval.urlScore) {
      primaryUrlEval = ev;
    }
  }

  const primaryUrlInfo = primaryUrlEval ? primaryUrlEval.urlInfo : null;
  if (primaryUrlEval) {
    score += primaryUrlEval.urlScore;
    signals.push(...primaryUrlEval.urlSignals);
  }

  // Regla estricta FAKE_GOV_PATTERN: menciona institución pública EC pero enlace no es .gob.ec / .mil.ec
  const mentionsGov = includesKeyword(normText, mergedRules.public_institutions_keywords);
  const mentionsBrand = includesKeyword(normText, mergedRules.brand_keywords);
  if (mentionsGov && primaryUrlInfo && !primaryUrlInfo.isGov && primaryUrlInfo.host !== "esquema-no-web") {
    addSignal(
      "FAKE_GOV_PATTERN",
      "Menciona una institución pública de Ecuador pero el enlace NO termina en .gob.ec ni .mil.ec.",
      "Nunca realices trámites estatales fuera de dominios .gob.ec o .mil.ec."
    );
  }

  // Detección de suplantación de correo remitente (@gmail/@hotmail o dominio no .gob.ec)
  const FREE_MAIL_DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "live.com", "icloud.com", "proton.me"];
  const rawEmails = Array.from(new Set(text.match(/(?<![:/])\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi) || []));
  for (const em of rawEmails) {
    const [localPartRaw, domainRaw] = em.split("@");
    const localPart = normalizeText(localPartRaw);
    const domain = domainRaw.toLowerCase();
    const isGovMail = (mergedDomains.official_gov_suffixes || [".gob.ec", ".mil.ec"]).some((s) => domain.endsWith(s));
    const localImpersonates = /(registro|sri|iess|banco|pichincha|pacifico|guayaquil|produbanco|ant|spdp|soporte|alertas)/.test(localPart);
    if (FREE_MAIL_DOMAINS.includes(domain) && (mentionsGov || mentionsBrand || localImpersonates)) {
      addSignal(
        "SPOOFED_FREE_EMAIL",
        `El correo remitente (${em}) usa un proveedor gratuito (@${domain}). Instituciones públicas y bancos jamás escriben desde correos gratuitos.`,
        "No respondas ni descargues adjuntos de correos gratuitos que simulen bancos o entidades públicas."
      );
      break;
    }
    if (mentionsGov && !isGovMail && !FREE_MAIL_DOMAINS.includes(domain)) {
      addSignal(
        "NON_GOV_EMAIL_FOR_PUBLIC_ENTITY",
        `El correo (${em}) menciona una institución pública del Ecuador pero no termina en .gob.ec ni .mil.ec.`,
        "Verifica siempre que los avisos estatales provengan de un dominio oficial .gob.ec."
      );
      break;
    }
  }

  // Ingeniería social en texto
  const se = mergedRules.social_engineering || DEFAULT_SCAM_RULES.social_engineering;
  const hasOtp = includesKeyword(normText, se.otp_and_keys);
  const hasBio = includesKeyword(normText, se.biometric_and_id);
  const hasUrgency = includesKeyword(normText, se.urgency);
  const hasPromise = includesKeyword(normText, se.deceptive_promises);

  const defensivePhrases = mergedRules.defensive_phrases || DEFAULT_SCAM_RULES.defensive_phrases;
  const isDefensiveWarning = includesKeyword(normText, defensivePhrases);

  if ((hasOtp || hasBio) && !isDefensiveWarning) {
    addSignal(
      "SENSITIVE_DATA_REQUEST",
      hasBio
        ? "Solicita datos sensibles (código dactilar, foto de cédula, selfie o biometría)."
        : "Solicita claves, PIN, CVV, token o códigos de verificación (OTP).",
      "Ninguna entidad legítima pide estos códigos por mensaje o enlace."
    );
  }
  if (hasUrgency && !isDefensiveWarning) {
    addSignal(
      "URGENCY_COERCION",
      "Utiliza lenguaje de urgencia o amenaza para presionar una respuesta rápida.",
      "Detente y verifica por un canal oficial antes de actuar."
    );
  }
  if (hasPromise && !isDefensiveWarning) {
    addSignal(
      "DECEPTIVE_PROMISE",
      "Incluye promesas frecuentes en fraudes (limpiar buró, devolución inmediata, bono o premio).",
      "Desconfía de beneficios inmediatos enviados por mensaje."
    );
  }

  // Coincidencia positiva con dominio oficial verificado cuando no hay señales de riesgo
  if (primaryUrlInfo && (primaryUrlInfo.isGov || primaryUrlInfo.isTrusted) && signals.length === 0) {
    signals.push({
      code: "OFFICIAL_DOMAIN_MATCH",
      points: 0,
      detail: `El enlace coincide con un dominio oficial verificado (${primaryUrlInfo.host}).`,
      action: "Aun así, nunca entregues códigos OTP ni claves por terceros."
    });
  }

  const boundedScore = Math.max(0, Math.min(100, score));
  let riskLevel = "bajo";
  let summary = "No se detectaron señales fuertes de fraude, pero mantén precaución habitual.";

  if (boundedScore >= thresholds.critico) {
    riskLevel = "critico";
    summary = "Alta probabilidad de estafa o suplantación. No abras el enlace ni compartas ningún dato.";
  } else if (boundedScore >= thresholds.alto) {
    riskLevel = "alto";
    summary = "Presenta múltiples señales de riesgo. Verifica por un canal oficial antes de continuar.";
  } else if (boundedScore >= thresholds.precaucion) {
    riskLevel = "precaucion";
    summary = "Contiene indicios sospechosos. Revisa cuidadosamente el dominio y el remitente.";
  }

  return {
    domain: primaryUrlInfo ? primaryUrlInfo.host : "sin-url",
    defangedDomain: primaryUrlInfo ? primaryUrlInfo.defangedHost : "sin-url",
    urls_detected: rawUrls.length,
    risk_score: boundedScore,
    risk_level: riskLevel,
    summary,
    signals,
    urlInfo: primaryUrlInfo,
    rules_version: mergedRules.version || "2026.12.28",
    sources: {
      heuristics_ec: "ok",
      local_feeds: "ok",
      doh: "not_run",
      rdap: "not_run"
    },
    checked_at: new Date().toISOString()
  };
}
