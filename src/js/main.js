/**
 * Punto de entrada de Escudo Digital Ecuador — Latitud 0 · Mitad del Mundo (ONYXGROUP).
 * Orquesta las 5 Estaciones Ecuatoriales:
 * 01 · Verificador anti-estafas + correos falsos + Escudo PII + DoH/RDAP + PNG WhatsApp
 * 02 · Protocolo «Ya caí» (15 min) + Modo Pánico SÍ/NO
 * 03 · Rastreo de Fugas de Datos (XposedOrNot + HIBP k-Anonymity + Correo Trampa + SPDP)
 * 04 · Forense (Cédula/RUC, Comprobantes EXIF/PNG, QR) + Directorio .gob.ec + Plan 11 pasos
 * 05 · Escuela «¿Caerías?» + Cartel A4 + LOPDP 2026 + Feeds JSON auditables
 */

import {
  DEFAULT_OFFICIAL_DOMAINS,
  DEFAULT_SCAM_RULES,
  analyzeInput,
  defangUrl,
  normalizeText
} from "./analyzer.js";
import { initBreachTracker } from "./breach_tracker.js";
import { downloadCanvasPng, renderWarningCard, shareCanvasPng } from "./card_canvas.js";
import { initChecklist } from "./checklist.js";
import { initCitizenSchool } from "./citizen_school.js";
import { runDomainChecks } from "./domain_check.js";
import {
  EASY_INSTRUCTIONS_SPEECH,
  STORAGE_CONTRAST,
  buildPlainVerdict,
  speakText,
  stopSpeaking
} from "./easy_mode.js";
import { detectAndMaskPii } from "./ec_id_validator.js";
import { initEmergencyHub } from "./emergency_plan.js";
import { initForensics } from "./forensics.js";
import { initLopdpCalculator } from "./lopdp_calc.js";
import { clearEl, copyToClipboard, createEl, hideNotice, showNotice } from "./safe_dom.js";

const STORAGE_HISTORY = "onyx_escudo_history_v1";
const STORAGE_FAMILY = "onyx_escudo_family_v1";

const FALLBACK_QUICK_EXAMPLES = {
  emailScam:
    "De: alertas.registrocivil@gmail.com — ÚLTIMO AVISO Registro Civil: su cédula 1710034065 será bloqueada en 24 horas. Ingrese su código dactilar y OTP ahora en https://registro-civil-actualizacion.xyz/renovar o llame al 0991234567.",
  regcivil:
    "ÚLTIMO AVISO Registro Civil: su cédula será bloqueada en 24 horas por actualización obligatoria. Ingrese su código dactilar y código OTP ahora en https://registro-civil-actualizacion.xyz/renovar",
  bank:
    "Banco Pichincha: detectamos un intento sospechoso. Su cuenta será bloqueada en 24h si no valida su token y clave en http://bit.ly/validar-ec",
  homograph:
    "Alerta urgente IESS: reclame su devolución inmediata aquí https://admin@192.0.2.45:8443/pichincha-login/p\u0430cifico",
  official:
    "Información preventiva: puedes revisar las resoluciones vigentes de protección de datos y presentar consultas en el portal oficial https://spdp.gob.ec sin entregar claves ni códigos OTP."
};

async function fetchJsonSafe(url, fallback) {
  try {
    const resp = await fetch(url, { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } catch {
    return fallback;
  }
}

/* ============================================================================
   CONTROLES DE ACCESIBILIDAD EN MASTHEAD (VOZ, A+ LETRA GRANDE, OBSIDIANA 21:1)
   ============================================================================ */
function initAccessibilityBar() {
  const btnGuide = document.getElementById("btnSpeakGuide");
  const btnLarge = document.getElementById("btnToggleLarge");
  const btnContrast = document.getElementById("btnToggleContrast");
  let speakingGuide = false;

  function applyLarge(enabled) {
    document.body.classList.toggle("family-mode", enabled);
    btnLarge?.setAttribute("aria-pressed", enabled ? "true" : "false");
    try {
      localStorage.setItem(STORAGE_FAMILY, enabled ? "1" : "0");
    } catch {
      // Ignorar
    }
  }

  function applyContrast(enabled) {
    document.body.classList.toggle("high-contrast-dark", enabled);
    btnContrast?.setAttribute("aria-pressed", enabled ? "true" : "false");
    if (btnContrast) {
      btnContrast.textContent = enabled ? "Piedra caliza" : "Obsidiana 21:1";
    }
    try {
      localStorage.setItem(STORAGE_CONTRAST, enabled ? "1" : "0");
    } catch {
      // Ignorar
    }
  }

  try {
    if (localStorage.getItem(STORAGE_FAMILY) === "1") applyLarge(true);
    if (localStorage.getItem(STORAGE_CONTRAST) === "1") applyContrast(true);
  } catch {
    // Ignorar
  }

  btnLarge?.addEventListener("click", () => {
    applyLarge(!document.body.classList.contains("family-mode"));
  });

  btnContrast?.addEventListener("click", () => {
    applyContrast(!document.body.classList.contains("high-contrast-dark"));
  });

  btnGuide?.addEventListener("click", () => {
    if (speakingGuide) {
      stopSpeaking();
      speakingGuide = false;
      btnGuide.textContent = "Escuchar guía";
      btnGuide.setAttribute("aria-pressed", "false");
      return;
    }
    speakingGuide = true;
    btnGuide.textContent = "Detener voz";
    btnGuide.setAttribute("aria-pressed", "true");
    speakText(EASY_INSTRUCTIONS_SPEECH, {
      onEnd: () => {
        speakingGuide = false;
        btnGuide.textContent = "Escuchar guía";
        btnGuide.setAttribute("aria-pressed", "false");
      },
      onError: () => {
        speakingGuide = false;
        btnGuide.textContent = "Escuchar guía";
        btnGuide.setAttribute("aria-pressed", "false");
      }
    });
  });
}

/* ============================================================================
   NAVEGACIÓN ACCESIBLE EN 5 ESTACIONES + SUB-TABS
   ============================================================================ */
function initStations({ onStationChange } = {}) {
  const buttons = Array.from(document.querySelectorAll(".station-btn"));
  const panels = Array.from(document.querySelectorAll(".tab-panel"));

  function activate(btn, focus = false) {
    stopSpeaking();
    const targetId = btn.getAttribute("aria-controls");
    for (const b of buttons) {
      const selected = b === btn;
      b.setAttribute("aria-selected", selected ? "true" : "false");
      b.tabIndex = selected ? 0 : -1;
    }
    for (const p of panels) {
      p.classList.toggle("active", p.id === targetId);
    }
    onStationChange?.(btn.id);
    if (focus) btn.focus();
  }

  buttons.forEach((btn, idx) => {
    btn.addEventListener("click", () => activate(btn));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        activate(buttons[(idx + 1) % buttons.length], true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        activate(buttons[(idx - 1 + buttons.length) % buttons.length], true);
      } else if (e.key === "Home") {
        e.preventDefault();
        activate(buttons[0], true);
      } else if (e.key === "End") {
        e.preventDefault();
        activate(buttons[buttons.length - 1], true);
      }
    });
  });

  function wireSubTabs(attr, prefix) {
    const subBtns = Array.from(document.querySelectorAll(`[${attr}]`));
    subBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        subBtns.forEach((x) => {
          x.classList.toggle("active", x === btn);
          const panel = document.getElementById(`${prefix}-${x.getAttribute(attr)}`);
          if (panel) panel.classList.toggle("hidden", x !== btn);
        });
      });
    });
  }

  wireSubTabs("data-sub02", "sub02");
  wireSubTabs("data-sub03", "sub03");
  wireSubTabs("data-sub04", "sub04");
  wireSubTabs("data-sub05", "sub05");

  return {
    activateById: (id) => {
      const b = document.getElementById(id);
      if (b) activate(b);
    }
  };
}

/* ============================================================================
   HISTORIAL LOCAL (MÁX 5 — SOLO FECHA, DOMINIO DESARMADO Y PUNTAJE)
   ============================================================================ */
function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistoryEntry(result) {
  const list = loadHistory();
  list.unshift({
    ts: new Date(result.checked_at).toLocaleString("es-EC"),
    domain: result.defangedDomain,
    score: result.risk_score,
    level: result.risk_level.toUpperCase()
  });
  try {
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // Ignorar
  }
}

function renderHistory() {
  const container = document.getElementById("historyList");
  clearEl(container);
  const list = loadHistory();

  if (list.length === 0) {
    container?.appendChild(
      createEl("p", { className: "small muted", text: "Aún no tienes análisis registrados." })
    );
    return;
  }

  for (const h of list) {
    container?.appendChild(
      createEl("div", { className: "history-row" }, [
        createEl("span", { className: "mono", text: h.domain }),
        createEl("span", { className: "history-meta", text: `${h.level} · ${h.score}/100 · ${h.ts}` })
      ])
    );
  }
}

/* ============================================================================
   ESTACIÓN 01 · VERIFICADOR CIUDADANO + ESCUDO PII + DOSSIER TÉCNICO
   ============================================================================ */
function initScanner({ rules, officialDomains }) {
  const scanInput = document.getElementById("scanInput");
  const scannerNotice = document.getElementById("scannerNotice");
  const resultSection = document.getElementById("resultSection");
  const piiBanner = document.getElementById("piiBanner");
  const riskBadge = document.getElementById("riskBadge");
  const riskWord = document.getElementById("riskWord");
  const riskSummary = document.getElementById("riskSummary");
  const riskScore = document.getElementById("riskScore");
  const riskMeterTicks = document.getElementById("riskMeterTicks");
  const plainReasonsList = document.getElementById("plainReasonsList");
  const plainStepsList = document.getElementById("plainStepsList");
  const signalsList = document.getElementById("signalsList");
  const urlDetailsCard = document.getElementById("urlDetailsCard");
  const urlTechTable = document.getElementById("urlTechTable");
  const domainCheckNotice = document.getElementById("domainCheckNotice");
  const domainCheckGrid = document.getElementById("domainCheckGrid");
  const exportNotice = document.getElementById("exportNotice");
  const canvasWrap = document.getElementById("canvasWrap");
  const warningCanvas = document.getElementById("warningCanvas");
  const btnSpeakResult = document.getElementById("btnSpeakResult");

  const quickExamples = { ...FALLBACK_QUICK_EXAMPLES, ...(rules.quick_examples || {}) };
  let lastAnalysis = null;
  let lastPlain = null;
  let speakingResult = false;

  function resetResultVoice() {
    speakingResult = false;
    if (btnSpeakResult) {
      btnSpeakResult.textContent = "Escuchar resultado en voz alta";
      btnSpeakResult.setAttribute("aria-pressed", "false");
    }
  }

  function renderRiskMeter(score) {
    clearEl(riskMeterTicks);
    const filled = Math.round((Math.max(0, Math.min(100, score)) / 100) * 20);
    for (let i = 0; i < 20; i++) {
      riskMeterTicks?.appendChild(
        createEl("span", { className: `risk-tick${i < filled ? " filled" : ""}` })
      );
    }
  }

  function renderAnalysis(result, rawText) {
    lastAnalysis = result;
    lastPlain = buildPlainVerdict(result);
    stopSpeaking();
    resetResultVoice();

    resultSection.className = `verdict-monument verdict-${result.risk_level}`;
    hideNotice(domainCheckNotice);
    clearEl(domainCheckGrid);
    domainCheckGrid?.classList.add("hidden");
    hideNotice(exportNotice);
    canvasWrap?.classList.add("hidden");

    riskBadge.textContent = lastPlain.badge;
    riskWord.textContent = lastPlain.headline;
    riskSummary.textContent = lastPlain.lead;
    riskScore.textContent = String(result.risk_score);
    renderRiskMeter(result.risk_score);

    // Escudo automático de datos personales (PII)
    const pii = detectAndMaskPii(rawText);
    if (pii.found.length > 0 && piiBanner) {
      piiBanner.textContent =
        `ESCUDO DE DATOS PERSONALES: detectamos ${pii.found.join(", ")} en el mensaje pegado. ` +
        `Se ocultarán automáticamente al compartir el aviso: "${pii.masked.slice(0, 140)}..."`;
      piiBanner.classList.remove("hidden");
    } else {
      piiBanner?.classList.add("hidden");
    }

    clearEl(plainReasonsList);
    for (const reason of lastPlain.reasons) {
      plainReasonsList.appendChild(createEl("li", { text: `— ${reason}` }));
    }

    clearEl(plainStepsList);
    lastPlain.steps.forEach((step, idx) => {
      plainStepsList.appendChild(
        createEl("li", {}, [
          createEl("span", { className: "step-box-num", text: String(idx + 1).padStart(2, "0") }),
          createEl("span", { text: step })
        ])
      );
    });

    clearEl(signalsList);
    if (result.signals.length === 0) {
      signalsList.appendChild(
        createEl("p", { className: "small muted", text: "Sin señales heurísticas de riesgo en el texto ingresado." })
      );
    } else {
      result.signals.forEach((sig, index) => {
        signalsList.appendChild(
          createEl("div", { className: "signal-row" }, [
            createEl("span", { className: "signal-index", text: String(index + 1).padStart(2, "0") }),
            createEl("div", {}, [
              createEl("div", { className: "signal-head" }, [
                createEl("span", { className: "signal-code", text: sig.code }),
                createEl("span", { className: "signal-points", text: sig.points > 0 ? `+${sig.points}` : "0" })
              ]),
              createEl("p", { className: "small", text: sig.detail }),
              createEl("p", { className: "small muted mt-2", text: `→ ${sig.action}` })
            ])
          ])
        );
      });
    }

    clearEl(urlTechTable);
    if (result.urlInfo) {
      urlDetailsCard?.classList.remove("hidden");
      const rows = [
        ["URL desarmada", result.urlInfo.defanged],
        ["Protocolo", result.urlInfo.protocol],
        ["Host", result.urlInfo.defangedHost],
        ["Homógrafo", result.urlInfo.punycode],
        ["Extensión (TLD)", result.urlInfo.tld],
        ["Oficial .gob.ec", result.urlInfo.isGov ? "Sí" : "No"],
        ["Subdominios", String(result.urlInfo.subdomains)],
        ["URLs en texto", String(result.urls_detected)]
      ];
      for (const [k, v] of rows) {
        urlTechTable.appendChild(
          createEl("tr", {}, [
            createEl("th", { text: k }),
            createEl("td", { className: "mono", text: v })
          ])
        );
      }
    } else {
      urlDetailsCard?.classList.add("hidden");
    }

    saveHistoryEntry(result);
    renderHistory();
    resultSection.focus({ preventScroll: false });
  }

  function runWithText(text) {
    const clean = String(text || "").trim();
    if (!clean) {
      showNotice(scannerNotice, "Pega o escribe un mensaje, enlace o correo antes de revisar.");
      return;
    }
    if (scanInput) scanInput.value = clean;
    hideNotice(scannerNotice);
    renderAnalysis(analyzeInput(clean, rules, officialDomains), clean);
  }

  document.getElementById("btnAnalyze")?.addEventListener("click", () => runWithText(scanInput?.value));

  document.getElementById("btnPaste")?.addEventListener("click", async () => {
    hideNotice(scannerNotice);
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (scanInput) scanInput.value = text;
        showNotice(scannerNotice, "Mensaje pegado desde el portapapeles. Ahora pulsa «Revisar si es estafa».");
      } else {
        showNotice(scannerNotice, "Mantén presionado dentro del cuadro y elige «Pegar».");
      }
    } catch {
      showNotice(scannerNotice, "Mantén presionado dentro del cuadro y elige «Pegar».");
    }
  });

  document.getElementById("btnClear")?.addEventListener("click", () => {
    stopSpeaking();
    resetResultVoice();
    if (scanInput) scanInput.value = "";
    resultSection?.classList.add("hidden");
    hideNotice(scannerNotice);
    hideNotice(domainCheckNotice);
    hideNotice(exportNotice);
    clearEl(domainCheckGrid);
    domainCheckGrid?.classList.add("hidden");
    lastAnalysis = null;
    lastPlain = null;
  });

  document.querySelectorAll("[data-example]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-example");
      runWithText(quickExamples[key] || "");
      resultSection?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  btnSpeakResult?.addEventListener("click", () => {
    if (!lastPlain) return;
    if (speakingResult) {
      stopSpeaking();
      resetResultVoice();
      return;
    }
    speakingResult = true;
    btnSpeakResult.textContent = "Detener voz";
    btnSpeakResult.setAttribute("aria-pressed", "true");
    speakText(lastPlain.spokenScript, {
      onEnd: resetResultVoice,
      onError: (err) => {
        resetResultVoice();
        showNotice(exportNotice, err);
      }
    });
  });

  document.getElementById("btnCopyFamilyAlert")?.addEventListener("click", () => {
    if (!lastPlain) return;
    copyToClipboard(
      `${lastPlain.familyShareText}\n(Datos personales ocultados automáticamente)`,
      exportNotice,
      "Aviso limpio copiado sin cédulas, teléfonos ni tarjetas."
    );
  });

  const btnCheckDomain = document.getElementById("btnCheckDomain");
  btnCheckDomain?.addEventListener("click", async () => {
    if (!lastAnalysis || !lastAnalysis.urlInfo) return;
    const host = lastAnalysis.urlInfo.host;
    btnCheckDomain.disabled = true;
    clearEl(domainCheckGrid);
    domainCheckGrid?.classList.add("hidden");
    showNotice(domainCheckNotice, `Consultando DNS (DoH) y antigüedad (RDAP) para ${defangUrl(host)}...`);

    try {
      const { doh, rdap } = await runDomainChecks(host);
      lastAnalysis.sources.doh = doh.status;
      lastAnalysis.sources.rdap = rdap.status;

      hideNotice(domainCheckNotice);
      domainCheckGrid?.classList.remove("hidden");
      domainCheckGrid?.appendChild(
        createEl("div", { className: "domain-check-item" }, [
          createEl("h3", { text: `DNS público · ${doh.provider || "DoH"}` }),
          createEl("p", { text: doh.message })
        ])
      );
      domainCheckGrid?.appendChild(
        createEl("div", { className: "domain-check-item" }, [
          createEl("h3", { text: `Registro y antigüedad · ${rdap.provider || "RDAP"}` }),
          createEl("p", { text: rdap.message })
        ])
      );
    } finally {
      btnCheckDomain.disabled = false;
    }
  });

  document.getElementById("btnCopyJson")?.addEventListener("click", () => {
    if (!lastAnalysis) return;
    const payload = {
      domain: lastAnalysis.domain,
      defanged_domain: lastAnalysis.defangedDomain,
      risk_score: lastAnalysis.risk_score,
      risk_level: lastAnalysis.risk_level,
      summary: lastAnalysis.summary,
      signals: lastAnalysis.signals.map((s) => ({ code: s.code, points: s.points, detail: s.detail })),
      rules_version: lastAnalysis.rules_version,
      sources: lastAnalysis.sources,
      checked_at: lastAnalysis.checked_at
    };
    copyToClipboard(JSON.stringify(payload, null, 2), exportNotice, "JSON técnico copiado al portapapeles.");
  });

  document.getElementById("btnGenerateCard")?.addEventListener("click", async () => {
    if (!lastAnalysis) return;
    await renderWarningCard(warningCanvas, lastAnalysis);
    canvasWrap?.classList.remove("hidden");
    showNotice(exportNotice, "Tarjeta PNG Latitud 0 generada localmente con el logotipo real de ONYXGROUP.");
  });

  document.getElementById("btnDownloadPng")?.addEventListener("click", () => downloadCanvasPng(warningCanvas));
  document.getElementById("btnSharePng")?.addEventListener("click", () => {
    shareCanvasPng(warningCanvas, (msg) => showNotice(exportNotice, msg));
  });
  document.getElementById("btnPrintReport")?.addEventListener("click", () => window.print());

  document.getElementById("btnClearHistory")?.addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_HISTORY);
    } catch {
      // Ignorar
    }
    renderHistory();
  });

  renderHistory();
  return { runWithText };
}

/* ============================================================================
   DIRECTORIO VERIFICADO .GOB.EC Y BOLETÍN DIGERCIC
   ============================================================================ */
function initDirectory(officialDomains) {
  const statusCard = document.getElementById("incidentStatusCard");
  const dirSearch = document.getElementById("dirSearch");
  const directoryGrid = document.getElementById("directoryGrid");
  const filterButtons = Array.from(document.querySelectorAll("#dirFilters .pill-btn"));

  const status = officialDomains.incident_status;
  if (status && statusCard) {
    clearEl(statusCard);
    const matrix = createEl("div", { className: "status-matrix" });
    (status.boxes || []).forEach((box, idx) => {
      const tagClass = box.tone === "dark" ? "tag tag-inverted" : "tag";
      matrix.appendChild(
        createEl("div", { className: "status-cell" }, [
          createEl("div", { className: "status-cell-head" }, [
            createEl("span", { className: "mono small muted", text: String(idx + 1).padStart(2, "0") }),
            createEl("span", { className: tagClass, text: box.title })
          ]),
          createEl("p", { className: "small", text: box.detail })
        ])
      );
    });

    statusCard.appendChild(createEl("span", { className: "tag tag-inverted", text: status.badge }));
    statusCard.appendChild(createEl("h2", { className: "bulletin-title", text: status.entity }));
    statusCard.appendChild(createEl("p", { className: "small muted", text: status.lead }));
    statusCard.appendChild(matrix);
    statusCard.appendChild(
      createEl("p", { className: "small" }, [
        createEl("strong", { text: "Nota aclaratoria: " }),
        status.note
      ])
    );
  }

  let activeCat = "Todos";
  const items = Array.isArray(officialDomains.directory) ? officialDomains.directory : [];

  function renderDirectory() {
    const q = normalizeText(dirSearch?.value);
    clearEl(directoryGrid);
    const filtered = items.filter((item) => {
      const matchCat = activeCat === "Todos" || item.category === activeCat;
      const matchText =
        !q || normalizeText(`${item.title} ${item.domain} ${item.description}`).includes(q);
      return matchCat && matchText;
    });

    if (filtered.length === 0) {
      directoryGrid?.appendChild(
        createEl("p", { className: "muted", text: "No hay resultados para ese filtro." })
      );
      return;
    }

    filtered.forEach((item, idx) => {
      directoryGrid?.appendChild(
        createEl("article", { className: "dir-entry" }, [
          createEl("div", { className: "dir-entry-top" }, [
            createEl("span", { className: "tag", text: item.category }),
            createEl("span", { className: "mono small muted", text: String(idx + 1).padStart(2, "0") })
          ]),
          createEl("h3", { className: "dir-entry-title", text: item.title }),
          createEl("div", { className: "dir-domain", text: item.domain }),
          createEl("p", { className: "small muted", text: item.description })
        ])
      );
    });
  }

  dirSearch?.addEventListener("input", renderDirectory);
  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCat = btn.getAttribute("data-cat") || "Todos";
      renderDirectory();
    });
  });

  renderDirectory();
}

/* ============================================================================
   RECEPCIÓN DE PWA SHARE TARGET (COMPARTIR DIRECTO DESDE WHATSAPP)
   ============================================================================ */
function handleIncomingShareParams(scanner, stations) {
  try {
    const params = new URLSearchParams(window.location.search);
    const parts = [params.get("title"), params.get("text"), params.get("url")]
      .map((s) => (s || "").trim())
      .filter(Boolean);
    if (parts.length > 0) {
      stations.activateById("tab-scanner");
      scanner.runWithText(parts.join(" "));
      return;
    }
    const modo = (params.get("modo") || "").toLowerCase();
    if (modo === "panico") stations.activateById("tab-panic");
    if (modo === "fugas") stations.activateById("tab-leaks");
  } catch {
    // Ignorar
  }
}

/* ============================================================================
   REGISTRO DEL SERVICE WORKER OFFLINE («MODO CERO MEGAS»)
   ============================================================================ */
function registerOfflineWorker() {
  if ("serviceWorker" in navigator && window.location.protocol === "https:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Silencioso si el host no soporta SW
      });
    });
  }
}

/* ============================================================================
   ARRANQUE DE LA APLICACIÓN
   ============================================================================ */
async function bootstrap() {
  initAccessibilityBar();

  const [rules, officialDomains] = await Promise.all([
    fetchJsonSafe("./data/scam_rules_ec.json", DEFAULT_SCAM_RULES),
    fetchJsonSafe("./data/official_domains_ec.json", DEFAULT_OFFICIAL_DOMAINS)
  ]);

  const scanner = initScanner({ rules, officialDomains });
  initEmergencyHub({ speakText, stopSpeaking });
  const breachTracker = initBreachTracker({ speakText });
  const forensics = initForensics({ rules, officialDomains });
  initDirectory(officialDomains);
  initChecklist();
  initCitizenSchool();
  initLopdpCalculator({ rules, officialDomains });

  const stations = initStations({
    onStationChange: (tabId) => {
      if (tabId !== "tab-leaks") breachTracker.clearSensitivePass();
      if (tabId !== "tab-forensics") forensics.stopQrCamera();
    }
  });

  handleIncomingShareParams(scanner, stations);
  registerOfflineWorker();
}

bootstrap();
