/**
 * Estación 03 · Rastreo de Fugas de Datos (3 motores reales y auditables).
 * 1) Rastreo por correo vía XposedOrNot API (opt-in explícito, cero almacenamiento propio).
 * 2) Verificador de contraseñas filtradas vía HIBP Pwned Passwords (k-Anonymity SHA-1 + Add-Padding).
 * 3) Rastreador de fugas locales en Ecuador mediante Correo Trampa (+alias) y Reclamo Formal SPDP/LOPDP.
 */

import { normalizeText } from "./analyzer.js";
import { clearEl, copyToClipboard, createEl, hideNotice, showNotice } from "./safe_dom.js";

const STORAGE_CANARIES = "onyx_escudo_canaries_v1";
const COMMON_EC_PATTERNS = [
  "ecuador",
  "quito",
  "guayaquil",
  "cuenca",
  "barcelona",
  "emelec",
  "liga",
  "pichincha",
  "123456",
  "password",
  "qwerty",
  "admin"
];

export const DEMO_EMAIL_BREACHES = [
  {
    breach: "Canva",
    domain: "canva.com",
    year: "2019",
    industry: "Diseño y productividad",
    records: "137,272,116",
    passwordRisk: "hardtocrack",
    data: ["Correos electrónicos", "Nombres completos", "Contraseñas (hash)", "Ciudades / países"],
    details:
      "Exposición de perfiles registrados antes de mayo de 2019. Riesgo de phishing dirigido usando tu nombre real."
  },
  {
    breach: "Deezer",
    domain: "deezer.com",
    year: "2022",
    industry: "Entretenimiento",
    records: "229,037,936",
    passwordRisk: "unknown",
    data: ["Correos electrónicos", "Fechas de nacimiento", "Nombres", "Ubicación aproximada"],
    details:
      "Base de respaldo de un proveedor externo expuesta. Los datos combinados se usan para ingeniería social."
  },
  {
    breach: "Taringa / Foro Histórico",
    domain: "taringa.net",
    year: "2017",
    industry: "Comunidad web",
    records: "28,722,877",
    passwordRisk: "easytocrack",
    data: ["Correos electrónicos", "Usuarios", "Contraseñas débiles (MD5)"],
    details:
      "Contraseñas almacenadas con hash MD5 fácil de descifrar. Si repetiste esa clave en correo o banca, cámbiala hoy."
  }
];

/**
 * Normaliza la respuesta de XposedOrNot (/v1/breach-analytics o /v1/check-email).
 */
export function normalizeXonBreaches(raw) {
  const list = [];
  const detailsArr = raw?.ExposedBreaches?.breaches_details;
  if (Array.isArray(detailsArr) && detailsArr.length > 0) {
    for (const b of detailsArr) {
      const xdata = String(b.xposed_data || "")
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);
      list.push({
        breach: b.breach || "Brecha registrada",
        domain: b.domain || "No especificado",
        year: String(b.xposed_date || "Sin fecha"),
        industry: b.industry || "General",
        records: b.xposed_records ? Number(b.xposed_records).toLocaleString("es-EC") : "No especificado",
        passwordRisk: b.password_risk || "unknown",
        data: xdata.length ? xdata : ["Correo electrónico"],
        details: b.details || "Incidente documentado en el índice público de filtraciones."
      });
    }
    return list;
  }

  const flat = Array.isArray(raw?.breaches?.[0])
    ? raw.breaches[0]
    : Array.isArray(raw?.breaches)
      ? raw.breaches
      : [];
  for (const name of flat) {
    if (typeof name === "string" && name.trim()) {
      list.push({
        breach: name.trim(),
        domain: "Verificado en índice",
        year: "Histórico",
        industry: "Servicios en línea",
        records: "N/D",
        passwordRisk: "unknown",
        data: ["Correo electrónico / datos de cuenta"],
        details: "Tu correo aparece asociado a esta filtración pública. Cambia cualquier contraseña reutilizada."
      });
    }
  }
  return list;
}

/**
 * Construye un plan de contención personalizado según los tipos de datos filtrados.
 */
export function buildBreachRemediationSteps(breaches) {
  const allData = normalizeText((breaches || []).flatMap((b) => b.data || []).join(" "));
  const hasWeakPass = (breaches || []).some((b) => /plain|easy/i.test(String(b.passwordRisk || "")));
  const hasPass = hasWeakPass || /(password|contrasena|clave)/.test(allData);
  const hasPhone = /(phone|telefono|celular|sms)/.test(allData);

  const steps = [];
  if (hasPass) {
    steps.push(
      "Cambia HOY la contraseña de tu correo principal y de cualquier cuenta donde hayas repetido una clave antigua (nunca repitas claves entre redes y banca)."
    );
  }
  steps.push("Activa verificación en dos pasos (2FA) con app autenticadora en tu correo, WhatsApp y banca.");
  if (hasPhone) {
    steps.push(
      "Tu teléfono estuvo expuesto: alerta ante llamadas falsas bancarias y solicita a tu operadora (Claro/Movistar/CNT) clave contra cambio de chip (SIM Swapping)."
    );
  }
  steps.push(
    "Desconfía de correos que mencionen tu nombre completo o ciudad para asustarte: suelen usar datos de estas filtraciones."
  );
  return steps;
}

/**
 * Auditoría matemática local de contraseña (100% offline).
 */
export function auditPasswordLocally(pw) {
  const str = String(pw || "");
  if (!str) return null;
  let pool = 0;
  if (/[a-z]/.test(str)) pool += 26;
  if (/[A-Z]/.test(str)) pool += 26;
  if (/[0-9]/.test(str)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(str)) pool += 32;
  const entropy = Math.round(str.length * Math.log2(Math.max(pool, 1)));
  const lower = normalizeText(str);
  const hits = COMMON_EC_PATTERNS.filter((p) => lower.includes(p));
  const issues = [];
  if (str.length < 12) issues.push("Menos de 12 caracteres (recomendado mínimo 12–16).");
  if (hits.length) issues.push(`Contiene palabra o secuencia muy adivinable: ${hits.join(", ")}.`);
  if (/^\d+$/.test(str)) issues.push("Solo contiene números (muy vulnerable a ataques automáticos).");
  const rating = issues.length === 0 && entropy >= 65 ? "FUERTE" : entropy >= 45 && hits.length === 0 ? "MEDIA" : "DÉBIL";
  return { length: str.length, entropy, rating, issues };
}

/**
 * Busca el sufijo SHA-1 de 35 caracteres dentro de la respuesta k-Anonymity de HIBP.
 */
export function parsePwnedRangeBody(body, suffix) {
  const target = String(suffix || "").trim().toUpperCase();
  if (!target) return 0;
  for (const line of String(body || "").split(/\r?\n/)) {
    const [s, c] = line.split(":");
    if (s && s.trim().toUpperCase() === target) {
      return parseInt(c, 10) || 0;
    }
  }
  return 0;
}

/**
 * Genera un Correo Trampa (+alias) para rastrear fugas locales en Ecuador.
 */
export function buildCanaryAlias(baseEmail, entity) {
  const cleanBase = String(baseEmail || "").trim().toLowerCase();
  const cleanEntity = String(entity || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanBase)) {
    return { valid: false, error: "Ingresa un correo principal válido." };
  }
  if (!cleanEntity) {
    return { valid: false, error: "Escribe el nombre de la empresa, tienda o institución." };
  }
  const [userRaw, domain] = cleanBase.split("@");
  const userClean = userRaw.split("+")[0];
  const tag = normalizeText(cleanEntity).replace(/[^a-z0-9]+/g, "").slice(0, 20) || "servicio";
  return {
    valid: true,
    entity: cleanEntity,
    tag,
    baseEmail: `${userClean}@${domain}`,
    alias: `${userClean}+${tag}@${domain}`
  };
}

/**
 * Extrae la etiqueta de un correo trampa (+alias) cuando llega spam/phishing.
 */
export function parseCanaryEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  const m = clean.match(/^([^+@]+)\+([^@]+)@([^@\s]+\.[^@\s]+)$/);
  if (!m) return null;
  return {
    alias: clean,
    baseEmail: `${m[1]}@${m[3]}`,
    tag: m[2].toLowerCase()
  };
}

/**
 * Redacta un borrador de Reclamo Formal de Derechos ARCO y aviso SPDP (LOPDP Ecuador).
 */
export function buildSpdpLeakClaim(entry, todayStr) {
  const dateText = todayStr || new Date().toLocaleDateString("es-EC", { dateStyle: "long" });
  return [
    `Quito / Ecuador, ${dateText}`,
    "",
    `SEÑORES: ${entry.entity.toUpperCase()} (Responsable de Tratamiento / Delegado de Protección de Datos)`,
    "Con copia informativa para registro ciudadano ante la Superintendencia de Protección de Datos Personales (spdp.gob.ec)",
    "",
    "ASUNTO: RECLAMO FORMAL POR PRESUNTA FILTRACIÓN O CESIÓN NO AUTORIZADA DE DATOS PERSONALES — EJERCICIO DE DERECHOS ARCO (LOPDP ECUADOR)",
    "",
    "Estimados señores:",
    `Mediante la presente comunico que el día ${entry.createdAt} entregué a su organización un correo electrónico exclusivo e identificable (${entry.alias}) creado únicamente para mi relación con ${entry.entity}.`,
    `Posteriormente he recibido comunicaciones no autorizadas, spam o intentos de suplantación dirigidos específicamente a esa dirección exclusiva (${entry.alias}), lo cual constituye un indicio técnico trazable de fuga, acceso indebido o transferencia a terceros sin mi consentimiento expreso.`,
    "",
    "Al amparo de la Ley Orgánica de Protección de Datos Personales (LOPDP) del Ecuador — Arts. 12 (transparencia), 13 (acceso), 15 (eliminación), 16 (oposición) y 43 (notificación de vulneraciones de seguridad) — solicito formalmente en el plazo legal de quince (15) días:",
    "1. Informar el origen de la exposición o a qué terceros se compartió mi dirección de correo.",
    "2. Confirmar si existió una vulneración de seguridad y si fue notificada a la SPDP conforme al Art. 43 de la LOPDP.",
    "3. Proceder con la eliminación definitiva y bloqueo de mis datos de contacto para fines comerciales o de terceros.",
    "",
    "En caso de no recibir respuesta fundamentada en el plazo de 15 días, procederé a presentar la denuncia formal ante la Superintendencia de Protección de Datos Personales (SPDP) adjuntando las cabeceras técnicas del correo recibido como evidencia.",
    "",
    "Atentamente,",
    "[Tu nombre completo y número de cédula]",
    `Correo de notificación: ${entry.baseEmail}`
  ].join("\n");
}

async function fetchWithTimeout(url, opts = {}, ms = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function sha1HexUpper(str) {
  const bytes = new TextEncoder().encode(String(str || ""));
  const hashBuf = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function loadCanaries() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_CANARIES) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCanaries(list) {
  try {
    localStorage.setItem(STORAGE_CANARIES, JSON.stringify(list));
  } catch {
    // Ignorar
  }
}

/**
 * Inicializa la interfaz de la Estación 03 · Fugas de Datos.
 */
export function initBreachTracker({ speakText }) {
  const emailInput = document.getElementById("breachEmailInput");
  const emailNotice = document.getElementById("emailBreachNotice");
  const emailOut = document.getElementById("emailBreachOut");
  const btnCheckEmail = document.getElementById("btnCheckEmailBreach");

  function renderEmailReport(email, breaches, modeLabel) {
    clearEl(emailOut);
    const exposed = breaches.length > 0;
    const card = createEl("div", { className: `verdict-monument ${exposed ? "verdict-critico" : "verdict-ok"}` });

    card.appendChild(
      createEl("div", { className: "verdict-header" }, [
        createEl("div", {}, [
          createEl("div", {
            className: "verdict-kicker",
            text: `${modeLabel} · ${exposed ? "CORREO VULNERADO EN FILTRACIONES" : "SIN FUGAS PÚBLICAS INDEXADAS"}`
          }),
          createEl("h3", {
            className: "verdict-word",
            text: exposed
              ? `Hallado en ${breaches.length} filtración${breaches.length === 1 ? "" : "es"}.`
              : "No aparece en brechas públicas conocidas."
          }),
          createEl("p", { className: "mono small muted mt-2", text: `Correo analizado: ${email}` })
        ]),
        createEl("div", {}, [
          createEl("div", { className: "verdict-score-num", text: String(breaches.length) }),
          createEl("div", { className: "mono small muted", text: "ORÍGENES DETECTADOS" })
        ])
      ])
    );

    if (exposed) {
      card.appendChild(
        createEl("div", { className: "guidance-subhead mt-4", text: "Dónde ocurrió cada fuga y qué datos quedaron expuestos" })
      );
      const list = createEl("div", { className: "breach-card-list" });
      for (const b of breaches) {
        const riskLabel =
          b.passwordRisk === "plaintext"
            ? "CONTRASEÑA EN TEXTO PLANO (CRÍTICO)"
            : b.passwordRisk === "easytocrack"
              ? "CONTRASEÑA FÁCIL DE DESCIFRAR (ALTO)"
              : b.passwordRisk === "hardtocrack"
                ? "CONTRASEÑA CON HASH FUERTE"
                : "REVISAR REUTILIZACIÓN DE CLAVE";
        list.appendChild(
          createEl("div", { className: "breach-item" }, [
            createEl("div", { className: "breach-item-top" }, [
              createEl("span", { className: "breach-source", text: `${b.breach} (${b.domain})` }),
              createEl("span", { className: "breach-year", text: `AÑO ${b.year}` })
            ]),
            createEl("p", { className: "small", text: b.details }),
            createEl("div", {
              className: "mono small muted mt-2",
              text: `Sector: ${b.industry} · Registros afectados: ${b.records} · Riesgo clave: ${riskLabel}`
            }),
            createEl(
              "div",
              { className: "tag-row" },
              b.data.map((d) => {
                const isCrit = /(password|contrasena|phone|telefono|credit|tarjeta|cedula)/i.test(normalizeText(d));
                return createEl("span", { className: `data-tag${isCrit ? " tag-critical" : ""}`, text: d });
              })
            )
          ])
        );
      }
      card.appendChild(list);

      const steps = buildBreachRemediationSteps(breaches);
      card.appendChild(createEl("div", { className: "guidance-subhead mt-4", text: "Qué debes hacer ahora mismo" }));
      card.appendChild(
        createEl(
          "ol",
          { className: "plain-steps" },
          steps.map((s, i) =>
            createEl("li", {}, [
              createEl("span", { className: "step-box-num", text: String(i + 1).padStart(2, "0") }),
              createEl("span", { text: s })
            ])
          )
        )
      );

      const speakBtn = createEl("button", {
        className: "btn btn-primary btn-sm mt-4",
        text: "Escuchar diagnóstico en voz alta",
        attrs: { type: "button" }
      });
      speakBtn.addEventListener("click", () => {
        const names = breaches.map((b) => `${b.breach} en ${b.year}`).join(", ");
        speakText?.(`Tu correo apareció en ${breaches.length} filtraciones conocidas: ${names}. Acción principal: ${steps[0]} ${steps[1]}`);
      });
      card.appendChild(speakBtn);
    } else {
      card.appendChild(
        createEl("p", {
          className: "mt-3",
          text: "Buena señal: este correo no figura en las brechas globales indexadas. Para detectar fugas en comercios o entidades locales de Ecuador, usa la pestaña «Correo Trampa (+)»."
        })
      );
    }

    emailOut.appendChild(card);
    emailOut.classList.remove("hidden");
  }

  function renderEmailFallback(email, errReason) {
    clearEl(emailOut);
    const fbDemoBtn = createEl("button", {
      className: "btn btn-sm",
      text: "Ver informe demo aquí mismo",
      attrs: { type: "button" }
    });
    fbDemoBtn.addEventListener("click", () =>
      renderEmailReport(email, DEMO_EMAIL_BREACHES, "MODO DEMOSTRACIÓN (ESTRUCTURA REAL XPOSEDORNOT)")
    );

    emailOut.appendChild(
      createEl("div", { className: "verdict-monument verdict-precaucion" }, [
        createEl("div", { className: "verdict-kicker", text: "CONSULTA DIRECTA NO DISPONIBLE TEMPORALMENTE" }),
        createEl("h3", { className: "verdict-word", text: "Puedes verificarlo al instante en los portales oficiales." }),
        createEl("p", { className: "mt-2", text: `Motivo técnico: ${errReason}.` }),
        createEl("div", { className: "btn-row mt-3" }, [
          createEl("a", {
            className: "btn btn-primary btn-sm",
            text: "Abrir XposedOrNot.com",
            attrs: { href: "https://xposedornot.com/", target: "_blank", rel: "noopener noreferrer" }
          }),
          createEl("a", {
            className: "btn btn-sm",
            text: "Abrir Have I Been Pwned",
            attrs: { href: "https://haveibeenpwned.com/", target: "_blank", rel: "noopener noreferrer" }
          }),
          fbDemoBtn
        ])
      ])
    );
    emailOut.classList.remove("hidden");
  }

  btnCheckEmail?.addEventListener("click", async () => {
    const email = (emailInput?.value || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showNotice(emailNotice, "Ingresa un correo electrónico válido (ejemplo: nombre@gmail.com).");
      return;
    }
    hideNotice(emailNotice);
    btnCheckEmail.disabled = true;
    btnCheckEmail.textContent = "Consultando índice...";
    try {
      const res = await fetchWithTimeout(
        `https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(email)}`,
        { headers: { Accept: "application/json" } },
        9500
      );
      if (res.status === 404) {
        renderEmailReport(email, [], "CONSULTA EN VIVO · XPOSEDORNOT");
      } else if (res.status === 429) {
        renderEmailFallback(email, "Límite temporal de consultas gratuitas alcanzado (HTTP 429)");
      } else if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      } else {
        const data = await res.json();
        if (data?.Error && /not found/i.test(data.Error)) {
          renderEmailReport(email, [], "CONSULTA EN VIVO · XPOSEDORNOT");
        } else {
          renderEmailReport(email, normalizeXonBreaches(data), "CONSULTA EN VIVO · XPOSEDORNOT");
        }
      }
    } catch (err) {
      renderEmailFallback(
        email,
        err?.name === "AbortError" ? "Tiempo de espera agotado (sin conexión)" : "Conexión bloqueada por red o CORS"
      );
    } finally {
      btnCheckEmail.disabled = false;
      btnCheckEmail.textContent = "Rastrear fugas en vivo";
    }
  });

  document.getElementById("btnEmailBreachDemo")?.addEventListener("click", () => {
    const demoEmail = (emailInput?.value || "").trim() || "ciudadano.ec@gmail.com";
    if (emailInput) emailInput.value = demoEmail;
    hideNotice(emailNotice);
    renderEmailReport(demoEmail, DEMO_EMAIL_BREACHES, "INFORME DE DEMOSTRACIÓN · ESTRUCTURA REAL");
  });

  document.getElementById("btnEmailBreachCleanDemo")?.addEventListener("click", () => {
    const cleanEmail = (emailInput?.value || "").trim() || "correo.nuevo.ec@proton.me";
    if (emailInput) emailInput.value = cleanEmail;
    hideNotice(emailNotice);
    renderEmailReport(cleanEmail, [], "SIMULACIÓN · CORREO SIN EXPOSICIONES");
  });

  // Motor 2: Contraseña filtrada con k-Anonymity real (HIBP Range API)
  const passInput = document.getElementById("pwnedPassInput");
  const passAuditBox = document.getElementById("passLocalAuditBox");
  const passNotice = document.getElementById("passNotice");
  const passOut = document.getElementById("passBreachOut");
  const btnCheckPass = document.getElementById("btnCheckPassword");

  function renderLocalAudit(pw) {
    clearEl(passAuditBox);
    const audit = auditPasswordLocally(pw);
    if (!audit) return;
    const cls = audit.rating === "FUERTE" ? "verdict-ok" : audit.rating === "MEDIA" ? "verdict-precaucion" : "verdict-critico";
    passAuditBox.appendChild(
      createEl("div", { className: `verdict-monument verdict-flush ${cls}` }, [
        createEl("div", { className: "verdict-kicker", text: `AUDITORÍA LOCAL · FORTALEZA ${audit.rating}` }),
        createEl("table", { className: "tech-table mt-2" }, [
          createEl("tr", {}, [createEl("th", { text: "Longitud" }), createEl("td", { className: "mono", text: `${audit.length} caracteres` })]),
          createEl("tr", {}, [createEl("th", { text: "Entropía estimada" }), createEl("td", { className: "mono", text: `${audit.entropy} bits` })]),
          createEl("tr", {}, [
            createEl("th", { text: "Diagnóstico" }),
            createEl("td", { text: audit.issues.length ? audit.issues.join(" ") : "Buena longitud y variedad de caracteres." })
          ])
        ])
      ])
    );
  }

  function renderPasswordResult(prefix, suffix, count, offlineMsg) {
    clearEl(passOut);
    const pwned = count > 0;
    const cls = offlineMsg ? "verdict-precaucion" : pwned ? "verdict-critico" : "verdict-ok";
    const card = createEl("div", { className: `verdict-monument ${cls}` }, [
      createEl("div", {
        className: "verdict-kicker",
        text: offlineMsg
          ? "SIN CONEXIÓN A HIBP (HASH SHA-1 LOCAL COMPLETADO)"
          : pwned
            ? "ALERTA CRÍTICA · CONTRASEÑA FILTRADA"
            : "VERIFICADO · 0 APARICIONES EN FILTRACIONES"
      }),
      createEl("h3", {
        className: "verdict-word",
        text: offlineMsg
          ? "Hash calculado localmente, sin acceso a red."
          : pwned
            ? `Apareció ${count.toLocaleString("es-EC")} veces en fugas.`
            : "No figura en filtraciones conocidas."
      }),
      createEl("p", {
        className: "mt-2",
        text: offlineMsg
          ? `${offlineMsg}. Tu contraseña nunca salió del dispositivo.`
          : pwned
            ? "Esta contraseña circula en listas públicas usadas por atacantes automatizados. Cámbiala de inmediato en bancos, correo y redes."
            : "No apareció en el corpus de contraseñas filtradas de Have I Been Pwned. Asegúrate de que sea única y de al menos 12 caracteres."
      }),
      createEl("div", { className: "hash-proof-grid" }, [
        createEl("div", {}, [
          createEl("div", { className: "guidance-subhead", text: "Enviado a HIBP (solo 5 chars)" }),
          createEl("div", { className: "hash-box hash-sent", text: prefix }),
          createEl("div", { className: "small muted mt-2", text: "Compartido por cientos de claves distintas." })
        ]),
        createEl("div", {}, [
          createEl("div", { className: "guidance-subhead", text: "Comparado 100% en tu navegador (35 chars)" }),
          createEl("div", { className: "hash-box hash-local", text: suffix }),
          createEl("div", { className: "small muted mt-2", text: "Nunca viajó por internet · Header Add-Padding: true." })
        ])
      ])
    ]);
    passOut.appendChild(card);
    passOut.classList.remove("hidden");
  }

  passInput?.addEventListener("input", () => renderLocalAudit(passInput.value));
  document.getElementById("btnTogglePassVis")?.addEventListener("click", (e) => {
    if (!passInput) return;
    const show = passInput.type === "password";
    passInput.type = show ? "text" : "password";
    e.currentTarget.textContent = show ? "Ocultar" : "Mostrar";
  });
  document.getElementById("btnClearPass")?.addEventListener("click", () => {
    if (passInput) passInput.value = "";
    clearEl(passAuditBox);
    passOut?.classList.add("hidden");
    hideNotice(passNotice);
  });
  document.querySelectorAll("[data-pass-sample]").forEach((b) => {
    b.addEventListener("click", () => {
      if (!passInput) return;
      passInput.value = b.getAttribute("data-pass-sample") || "";
      renderLocalAudit(passInput.value);
      btnCheckPass?.click();
    });
  });

  btnCheckPass?.addEventListener("click", async () => {
    const pw = passInput?.value || "";
    if (!pw) {
      showNotice(passNotice, "Escribe una contraseña o selecciona una prueba segura.");
      return;
    }
    hideNotice(passNotice);
    renderLocalAudit(pw);
    if (!window.crypto?.subtle) {
      showNotice(passNotice, "Web Crypto API requiere contexto seguro (HTTPS o localhost).");
      return;
    }
    btnCheckPass.disabled = true;
    btnCheckPass.textContent = "Calculando SHA-1...";
    let fullHash = "";
    try {
      fullHash = await sha1HexUpper(pw);
      const prefix = fullHash.slice(0, 5);
      const suffix = fullHash.slice(5);
      const res = await fetchWithTimeout(
        `https://api.pwnedpasswords.com/range/${prefix}`,
        { headers: { "Add-Padding": "true" } },
        8500
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const count = parsePwnedRangeBody(await res.text(), suffix);
      renderPasswordResult(prefix, suffix, count, null);
    } catch {
      const prefix = fullHash.slice(0, 5) || "LOCAL";
      const suffix = fullHash.slice(5) || "OFFLINE";
      renderPasswordResult(prefix, suffix, 0, "No hubo conexión a api.pwnedpasswords.com (modo sin internet)");
    } finally {
      btnCheckPass.disabled = false;
      btnCheckPass.textContent = "Verificar con k-Anonymity";
    }
  });

  // Motor 3: Correo Trampa (+alias) + Reclamo SPDP/LOPDP
  const canaryBase = document.getElementById("canaryBaseEmail");
  const canaryEntity = document.getElementById("canaryEntity");
  const canaryGenNotice = document.getElementById("canaryGenNotice");
  const canarySuspect = document.getElementById("canarySuspectInput");
  const canaryTraceOut = document.getElementById("canaryTraceOut");
  const canaryListWrap = document.getElementById("canaryListWrap");
  const spdpClaimWrap = document.getElementById("spdpClaimWrap");

  function renderSpdpClaim(entry) {
    clearEl(spdpClaimWrap);
    const letter = buildSpdpLeakClaim(entry);
    const ta = createEl("textarea", { className: "textarea-sans mt-3" });
    ta.value = letter;
    const notice = createEl("div", { className: "inline-notice" });
    const btnCopy = createEl("button", {
      className: "btn btn-primary btn-sm mt-3",
      text: "Copiar reclamo formal LOPDP / SPDP",
      attrs: { type: "button" }
    });
    btnCopy.addEventListener("click", () =>
      copyToClipboard(ta.value, notice, "Reclamo formal LOPDP / SPDP copiado al portapapeles.")
    );

    spdpClaimWrap.appendChild(
      createEl("div", { className: "verdict-monument verdict-critico" }, [
        createEl("div", { className: "verdict-kicker", text: `ORIGEN TRAZADO · RECLAMO LOPDP / SPDP (${entry.entity.toUpperCase()})` }),
        createEl("h3", { className: "verdict-word", text: `Evidencia vinculada a ${entry.entity}.` }),
        createEl("p", {
          className: "small mt-2",
          text: `Alias único afectado: ${entry.alias} · Creado el ${entry.createdAt}. Edita tus datos al final antes de enviarlo.`
        }),
        ta,
        btnCopy,
        notice
      ])
    );
    spdpClaimWrap.classList.remove("hidden");
  }

  function renderCanaryTable() {
    clearEl(canaryListWrap);
    const list = loadCanaries();
    if (!list.length) {
      canaryListWrap.appendChild(
        createEl("p", {
          className: "small muted mt-2",
          text: "Aún no tienes correos trampa guardados. Crea uno arriba o pulsa «Cargar 2 ejemplos»."
        })
      );
      return;
    }

    const tbody = createEl("tbody");
    list.forEach((item, idx) => {
      const btnCopy = createEl("button", { className: "btn btn-sm", text: "Copiar alias", attrs: { type: "button" } });
      btnCopy.addEventListener("click", () => copyToClipboard(item.alias, canaryGenNotice, `Alias copiado: ${item.alias}`));

      const btnReport = createEl("button", {
        className: "btn btn-danger btn-sm",
        text: "Me llegó spam → Reclamo",
        attrs: { type: "button" }
      });
      btnReport.addEventListener("click", () => {
        list[idx].leaked = true;
        saveCanaries(list);
        if (canarySuspect) canarySuspect.value = item.alias;
        renderCanaryTable();
        renderSpdpClaim(list[idx]);
      });

      tbody.appendChild(
        createEl("tr", {}, [
          createEl("td", { text: item.entity }),
          createEl("td", { className: "mono small", text: item.alias }),
          createEl("td", { className: "mono small muted", text: item.createdAt }),
          createEl("td", {}, [
            createEl("span", {
              className: `status-pill ${item.leaked ? "status-leaked" : "status-watching"}`,
              text: item.leaked ? "FUGA DETECTADA" : "VIGILANDO"
            })
          ]),
          createEl("td", {}, [createEl("div", { className: "btn-row" }, [btnCopy, btnReport])])
        ])
      );
    });

    canaryListWrap.appendChild(
      createEl("table", { className: "canary-table" }, [
        createEl("thead", {}, [
          createEl("tr", {}, [
            createEl("th", { text: "Empresa / Origen" }),
            createEl("th", { text: "Correo Trampa (+)" }),
            createEl("th", { text: "Fecha" }),
            createEl("th", { text: "Estado" }),
            createEl("th", { text: "Acciones" })
          ])
        ]),
        tbody
      ])
    );
  }

  document.getElementById("btnGenCanary")?.addEventListener("click", () => {
    const built = buildCanaryAlias(canaryBase?.value, canaryEntity?.value);
    if (!built.valid) {
      showNotice(canaryGenNotice, built.error);
      return;
    }
    const list = loadCanaries();
    list.unshift({
      entity: built.entity,
      tag: built.tag,
      alias: built.alias,
      baseEmail: built.baseEmail,
      createdAt: new Date().toLocaleDateString("es-EC", { dateStyle: "medium" }),
      leaked: false
    });
    saveCanaries(list);
    if (canaryEntity) canaryEntity.value = "";
    renderCanaryTable();
    copyToClipboard(built.alias, canaryGenNotice, `Alias creado y copiado: ${built.alias}. Úsalo solo en "${built.entity}".`);
  });

  document.getElementById("btnLoadCanaryDemos")?.addEventListener("click", () => {
    const existing = loadCanaries();
    const demos = [
      {
        entity: "Tienda Electrónica Centro",
        tag: "tiendaelectronica",
        alias: "maria.lopez+tiendaelectronica@gmail.com",
        baseEmail: "maria.lopez@gmail.com",
        createdAt: "12 nov 2026",
        leaked: false
      },
      {
        entity: "Gimnasio Norte Quito",
        tag: "gimnasionorte",
        alias: "maria.lopez+gimnasionorte@gmail.com",
        baseEmail: "maria.lopez@gmail.com",
        createdAt: "04 dic 2026",
        leaked: false
      }
    ];
    saveCanaries([...demos, ...existing.filter((x) => x.tag !== "tiendaelectronica" && x.tag !== "gimnasionorte")]);
    if (canaryBase) canaryBase.value = "maria.lopez@gmail.com";
    if (canarySuspect) canarySuspect.value = "maria.lopez+tiendaelectronica@gmail.com";
    renderCanaryTable();
    showNotice(canaryGenNotice, "2 ejemplos cargados. Ahora presiona «Identificar origen y redactar reclamo SPDP».");
  });

  document.getElementById("btnTraceCanary")?.addEventListener("click", () => {
    clearEl(canaryTraceOut);
    const parsed = parseCanaryEmail(canarySuspect?.value);
    if (!parsed) {
      canaryTraceOut.appendChild(
        createEl("div", {
          className: "inline-notice show",
          text: "Pega un correo con etiqueta '+', por ejemplo: maria.lopez+tiendaelectronica@gmail.com"
        })
      );
      return;
    }
    const list = loadCanaries();
    const foundIdx = list.findIndex((x) => x.alias.toLowerCase() === parsed.alias || x.tag === parsed.tag);
    let entry;
    if (foundIdx >= 0) {
      list[foundIdx].leaked = true;
      saveCanaries(list);
      entry = list[foundIdx];
      renderCanaryTable();
    } else {
      entry = {
        entity: `Entidad etiqueta "${parsed.tag}"`,
        tag: parsed.tag,
        alias: parsed.alias,
        baseEmail: parsed.baseEmail,
        createdAt: "fecha de registro original",
        leaked: true
      };
    }
    canaryTraceOut.appendChild(
      createEl("div", {
        className: "inline-notice show",
        text: `ORIGEN IDENTIFICADO: ${entry.entity} (etiqueta +${entry.tag}). Reclamo formal LOPDP generado abajo.`
      })
    );
    renderSpdpClaim(entry);
  });

  document.getElementById("btnClearCanaries")?.addEventListener("click", () => {
    saveCanaries([]);
    spdpClaimWrap?.classList.add("hidden");
    clearEl(canaryTraceOut);
    renderCanaryTable();
  });

  renderCanaryTable();

  return {
    clearSensitivePass: () => {
      if (passInput) passInput.value = "";
    }
  };
}
