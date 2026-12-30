/**
 * Modo Sencillo (Voz y Lectura Fácil) — Escudo Digital EC (ONYXGROUP).
 * Diseñado para adultos mayores, personas con baja visión o baja alfabetización:
 * - Traduce el análisis técnico de analyzer.js a lenguaje cotidiano sin jerga.
 * - Lectura en voz alta 100% local con Web Speech API (window.speechSynthesis).
 * - Cero envío de texto o audio a servidores externos.
 */

import { clearEl, copyToClipboard, createEl, hideNotice, showNotice } from "./safe_dom.js";

export const STORAGE_APP_MODE = "onyx_escudo_app_mode_v1";
export const STORAGE_CONTRAST = "onyx_escudo_contrast_v1";
export const STORAGE_TEXT_SCALE = "onyx_escudo_text_scale_v1";

const PLAIN_SIGNAL_MAP = {
  DANGEROUS_SCHEME: "El enlace tiene un código oculto peligroso que puede dañar o engañar a tu teléfono.",
  FAKE_GOV_PATTERN: "Dice ser una institución pública del Ecuador, pero su página web NO es oficial (.gob.ec).",
  SENSITIVE_DATA_REQUEST: "Te pide claves, códigos secretos que llegan por mensaje o datos de tu cédula.",
  URL_SHORTENER: "Oculta la dirección real del enlace usando un acortador para que no veas a dónde te lleva.",
  RAW_IP_URL: "Usa números raros en lugar de un nombre de página oficial.",
  URL_AT_TRICK: "Usa un truco con el símbolo arroba (@) para disfrazar la dirección real.",
  HOMOGRAPH_PUNYCODE: "Imita el nombre de una institución cambiando letras para confundir a la vista.",
  HIGH_ABUSE_TLD: "Usa una dirección web barata muy común en estafas por internet.",
  EXCESSIVE_SUBDOMAINS: "Tiene una dirección demasiado larga hecha para parecer oficial sin serlo.",
  INSECURE_HTTP: "La página no tiene candado de seguridad para proteger tus datos.",
  UNUSUAL_PORT: "La dirección apunta a una conexión extraña que no usan bancos ni entidades públicas.",
  BRAND_IN_UNOFFICIAL_DOMAIN: "Usa el nombre de un banco o entidad conocida dentro de una página falsa.",
  TYPOSQUATTING: "El nombre de la página está mal escrito a propósito para parecerse a una entidad real.",
  URGENCY_COERCION: "Te apura o te asusta con bloqueos o multas para que actúes sin pensar.",
  DECEPTIVE_PROMISE: "Promete bonos, premios, devoluciones rápidas o limpiar deudas de forma sospechosa.",
  SPOOFED_FREE_EMAIL: "El remitente escribe desde un correo gratuito (@gmail o @hotmail) haciéndose pasar por un banco o institución del Ecuador.",
  NON_GOV_EMAIL_FOR_PUBLIC_ENTITY: "Dice ser una institución pública del Ecuador, pero su correo NO termina en .gob.ec.",
  OFFICIAL_DOMAIN_MATCH: "La dirección coincide con un portal oficial verificado del Ecuador."
};

export const EASY_INSTRUCTIONS_SPEECH =
  "Bienvenido a Escudo Digital Ecuador desde la Latitud cero. " +
  "Aquí puedes revisar si un mensaje o correo es una estafa sin enviar tus datos a nadie. " +
  "Paso uno: pega el mensaje en el cuadro grande y toca Revisar si es estafa. " +
  "Paso dos: si te están llamando ahora o ya entregaste tus datos, abre la Estación dos de emergencia. " +
  "También tienes la Estación tres para rastrear fugas de tu correo o contraseña, la Estación cuatro para cédula, comprobantes, códigos QR y portales oficiales, y la Estación cinco para practicar e imprimir un cartel.";

/**
 * Convierte un resultado técnico de analyzeInput() en un veredicto de lectura fácil
 * y un guion hablado en español claro, sin siglas ni jerga técnica.
 */
export function buildPlainVerdict(result) {
  const level = result?.risk_level || "bajo";
  const signals = Array.isArray(result?.signals) ? result.signals : [];

  const reasons = [];
  for (const sig of signals) {
    const plain = PLAIN_SIGNAL_MAP[sig.code];
    if (plain && !reasons.includes(plain)) {
      reasons.push(plain);
    }
    if (reasons.length >= 3) break;
  }

  let verdict;
  if (level === "critico" || level === "alto") {
    verdict = {
      tone: "stop",
      symbol: "✕",
      badge: "PARE · PROBABLE ESTAFA",
      headline: "No abras este enlace ni respondas.",
      lead: "Este mensaje tiene señales fuertes de estafa o suplantación en Ecuador.",
      reasons:
        reasons.length > 0
          ? reasons
          : ["Presenta varias señales usadas en mensajes falsos para robar datos o dinero."],
      steps: [
        "No toques ningún enlace ni descargues nada.",
        "Nunca entregues códigos por mensaje, claves bancarias ni tu código dactilar.",
        "Borra el mensaje. Si tienes dudas, llama tú mismo al número oficial del reverso de tu tarjeta."
      ]
    };
  } else if (level === "precaucion") {
    verdict = {
      tone: "caution",
      symbol: "▲",
      badge: "TEN CUIDADO · REVISA ANTES",
      headline: "Detente y confirma por otro medio.",
      lead: "Encontramos señales sospechosas. No actúes con prisa.",
      reasons:
        reasons.length > 0
          ? reasons
          : ["Contiene frases o direcciones que requieren confirmación antes de confiar."],
      steps: [
        "No entres al enlace todavía.",
        "Confirma directamente llamando a la entidad o entrando manualmente a su página .gob.ec.",
        "Nunca compartas claves ni códigos que te lleguen por mensaje."
      ]
    };
  } else {
    verdict = {
      tone: "calm",
      symbol: "✓",
      badge: "NO SE VEN SEÑALES DE ESTAFA",
      headline: "No se detectaron alertas fuertes.",
      lead: "Aun así, mantén siempre precaución si no conoces a quien te escribe.",
      reasons:
        reasons.length > 0
          ? reasons
          : ["No se encontraron frases típicas de estafa ni enlaces falsos conocidos."],
      steps: [
        "Recuerda: ningún banco ni entidad pública pide claves o códigos por WhatsApp o llamada.",
        "Si un trámite es del Estado, verifica que la página termine en .gob.ec.",
        "Ante cualquier duda, consulta con un familiar de confianza antes de enviar datos."
      ]
    };
  }

  const spokenParts = [
    verdict.badge.replace("·", "."),
    verdict.headline,
    verdict.lead,
    "Por qué decimos esto:",
    ...verdict.reasons,
    "Qué debes hacer ahora:",
    ...verdict.steps.map((s, i) => `Paso ${i + 1}: ${s}`)
  ];

  const familyShareText = [
    `Aviso de Escudo Digital EC (${verdict.badge}):`,
    verdict.headline,
    result?.defangedDomain && result.defangedDomain !== "sin-url"
      ? `Dirección revisada (no abrir): ${result.defangedDomain}`
      : null,
    `Qué hacer: ${verdict.steps[0]} ${verdict.steps[1]}`
  ]
    .filter(Boolean)
    .join("\n");

  return {
    ...verdict,
    spokenScript: spokenParts.join(" "),
    familyShareText
  };
}

/**
 * Selecciona la mejor voz en español disponible localmente en el navegador.
 */
function pickSpanishVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const preferredLangs = ["es-ec", "es-419", "es-co", "es-mx", "es-us", "es-es", "es"];
  for (const pref of preferredLangs) {
    const exact = voices.find((v) => String(v.lang || "").toLowerCase() === pref);
    if (exact) return exact;
  }
  return voices.find((v) => String(v.lang || "").toLowerCase().startsWith("es")) || null;
}

export function isSpeechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function stopSpeaking() {
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignorar errores del motor de voz
    }
  }
}

export function speakText(text, { rate = 0.92, onStart, onEnd, onError } = {}) {
  if (!isSpeechSupported()) {
    onError?.("Tu navegador no tiene lectura en voz alta disponible.");
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text || ""));
    utterance.lang = "es-EC";
    utterance.rate = rate;
    utterance.pitch = 1;

    const voice = pickSpanishVoice(window.speechSynthesis.getVoices());
    if (voice) utterance.voice = voice;

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onError?.("No se pudo reproducir la voz en este dispositivo.");

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onError?.("No se pudo iniciar la lectura en voz alta.");
    return false;
  }
}

/**
 * Determina el modo inicial según URL (?modo=facil o #facil) o preferencia guardada.
 */
export function resolveInitialAppMode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const param = (params.get("modo") || "").toLowerCase();
    if (param === "facil" || param === "sencillo") return "easy";
    if (param === "tecnico") return "technical";
    if (window.location.hash.toLowerCase() === "#facil") return "easy";
    const saved = localStorage.getItem(STORAGE_APP_MODE);
    if (saved === "easy" || saved === "technical") return saved;
  } catch {
    // Fallback seguro
  }
  return "technical";
}

/**
 * Inicializa el Modo Sencillo (Voz y Lectura Fácil), cambio de modo dual y controles WCAG AAA.
 */
export function initEasyMode({ analyzeText, quickExamples, onOpenTechnicalWithText }) {
  const btnModeEasy = document.getElementById("btnModeEasy");
  const btnModeTech = document.getElementById("btnModeTech");
  const easySection = document.getElementById("easyModeView");
  const techMain = document.getElementById("technicalModeView");
  const tabsNav = document.getElementById("mainTabsNav");

  const easyInput = document.getElementById("easyScanInput");
  const btnEasyPaste = document.getElementById("btnEasyPaste");
  const btnEasyAnalyze = document.getElementById("btnEasyAnalyze");
  const btnEasyClear = document.getElementById("btnEasyClear");
  const btnSpeakGuide = document.getElementById("btnSpeakGuide");
  const btnCopyEasyLink = document.getElementById("btnCopyEasyLink");
  const btnToggleContrast = document.getElementById("btnToggleContrast");
  const textScaleButtons = Array.from(document.querySelectorAll("[data-text-scale]"));

  const easyNotice = document.getElementById("easyNotice");
  const easyResultCard = document.getElementById("easyResultCard");
  const easySymbol = document.getElementById("easyResultSymbol");
  const easyBadge = document.getElementById("easyResultBadge");
  const easyHeadline = document.getElementById("easyResultHeadline");
  const easyLead = document.getElementById("easyResultLead");
  const easyReasonsList = document.getElementById("easyReasonsList");
  const easyStepsList = document.getElementById("easyStepsList");
  const btnSpeakResult = document.getElementById("btnSpeakResult");
  const btnShareFamily = document.getElementById("btnShareFamily");
  const btnSeeTechDetails = document.getElementById("btnSeeTechDetails");
  const easyShareNotice = document.getElementById("easyShareNotice");

  let activeMode = resolveInitialAppMode();
  let lastPlainVerdict = null;
  let speakingTarget = null;

  function resetSpeakLabels() {
    speakingTarget = null;
    if (btnSpeakGuide) {
      btnSpeakGuide.textContent = "Escuchar cómo funciona";
      btnSpeakGuide.setAttribute("aria-pressed", "false");
    }
    if (btnSpeakResult) {
      btnSpeakResult.textContent = "Escuchar resultado en voz alta";
      btnSpeakResult.setAttribute("aria-pressed", "false");
    }
  }

  function toggleSpeech(targetKey, buttonEl, activeLabel, script, noticeEl) {
    if (speakingTarget === targetKey) {
      stopSpeaking();
      resetSpeakLabels();
      return;
    }
    stopSpeaking();
    resetSpeakLabels();
    speakingTarget = targetKey;
    buttonEl.textContent = activeLabel;
    buttonEl.setAttribute("aria-pressed", "true");

    speakText(script, {
      onEnd: resetSpeakLabels,
      onError: (errMsg) => {
        resetSpeakLabels();
        showNotice(noticeEl, errMsg);
      }
    });
  }

  function applyAppMode(mode, { updateUrl = true } = {}) {
    activeMode = mode === "easy" ? "easy" : "technical";
    stopSpeaking();
    resetSpeakLabels();

    const isEasy = activeMode === "easy";
    document.body.classList.toggle("easy-mode-active", isEasy);
    easySection?.classList.toggle("hidden", !isEasy);
    techMain?.classList.toggle("hidden", isEasy);
    tabsNav?.classList.toggle("hidden", isEasy);

    btnModeEasy?.setAttribute("aria-pressed", isEasy ? "true" : "false");
    btnModeTech?.setAttribute("aria-pressed", isEasy ? "false" : "true");

    try {
      localStorage.setItem(STORAGE_APP_MODE, activeMode);
    } catch {
      // Ignorar
    }

    if (updateUrl && typeof window !== "undefined" && window.history?.replaceState) {
      try {
        const url = new URL(window.location.href);
        if (isEasy) {
          url.searchParams.set("modo", "facil");
        } else {
          url.searchParams.delete("modo");
        }
        window.history.replaceState({}, "", url.toString());
      } catch {
        // Ignorar en entornos sandbox sin origen HTTP
      }
    }
  }

  // Alto contraste invertido (21:1 WCAG AAA para baja visión / fotofobia)
  function applyContrast(enabled) {
    document.body.classList.toggle("high-contrast-dark", enabled);
    if (btnToggleContrast) {
      btnToggleContrast.setAttribute("aria-pressed", enabled ? "true" : "false");
      btnToggleContrast.textContent = enabled ? "Fondo claro (normal)" : "Fondo oscuro (alto contraste)";
    }
    try {
      localStorage.setItem(STORAGE_CONTRAST, enabled ? "1" : "0");
    } catch {
      // Ignorar
    }
  }

  // Escala de texto en 3 niveles (normal, large, xlarge)
  function applyTextScale(scale) {
    const valid = ["normal", "large", "xlarge"].includes(scale) ? scale : "normal";
    document.body.classList.toggle("family-mode", valid === "large");
    document.body.classList.toggle("text-xlarge", valid === "xlarge");
    textScaleButtons.forEach((b) => {
      b.setAttribute("aria-pressed", b.getAttribute("data-text-scale") === valid ? "true" : "false");
    });
    try {
      localStorage.setItem(STORAGE_TEXT_SCALE, valid);
    } catch {
      // Ignorar
    }
  }

  function renderEasyResult(analysisResult) {
    const plain = buildPlainVerdict(analysisResult);
    lastPlainVerdict = plain;
    hideNotice(easyShareNotice);
    stopSpeaking();
    resetSpeakLabels();

    easyResultCard.className = `easy-verdict easy-verdict-${plain.tone}`;
    easySymbol.textContent = plain.symbol;
    easyBadge.textContent = plain.badge;
    easyHeadline.textContent = plain.headline;
    easyLead.textContent = plain.lead;

    clearEl(easyReasonsList);
    for (const reason of plain.reasons) {
      easyReasonsList.appendChild(createEl("li", { text: reason }));
    }

    clearEl(easyStepsList);
    plain.steps.forEach((step, idx) => {
      easyStepsList.appendChild(
        createEl("li", {}, [
          createEl("span", { className: "easy-step-num", text: String(idx + 1) }),
          createEl("span", { text: step })
        ])
      );
    });

    easyResultCard.classList.remove("hidden");
    easyResultCard.focus({ preventScroll: false });
    easyResultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function runEasyAnalysis() {
    hideNotice(easyNotice);
    const text = (easyInput?.value || "").trim();
    if (!text) {
      const msg = "Primero pega o escribe el mensaje sospechoso en el cuadro grande.";
      showNotice(easyNotice, msg);
      return;
    }
    const analysis = analyzeText(text);
    renderEasyResult(analysis);
  }

  btnModeEasy?.addEventListener("click", () => applyAppMode("easy"));
  btnModeTech?.addEventListener("click", () => applyAppMode("technical"));

  btnEasyAnalyze?.addEventListener("click", runEasyAnalysis);

  btnEasyPaste?.addEventListener("click", async () => {
    hideNotice(easyNotice);
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          easyInput.value = text;
          showNotice(easyNotice, "Mensaje pegado. Ahora toca «Revisar si es estafa».");
        } else {
          showNotice(easyNotice, "No hay texto copiado todavía. Copia el mensaje de WhatsApp o SMS y vuelve aquí.");
        }
      } else {
        showNotice(easyNotice, "Mantén presionado dentro del cuadro grande y elige «Pegar».");
      }
    } catch {
      showNotice(easyNotice, "Mantén presionado dentro del cuadro grande y elige «Pegar».");
    }
  });

  btnEasyClear?.addEventListener("click", () => {
    stopSpeaking();
    resetSpeakLabels();
    easyInput.value = "";
    easyResultCard.classList.add("hidden");
    hideNotice(easyNotice);
    hideNotice(easyShareNotice);
    lastPlainVerdict = null;
  });

  document.querySelectorAll("[data-easy-example]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-easy-example");
      easyInput.value = quickExamples[key] || "";
      runEasyAnalysis();
    });
  });

  btnSpeakGuide?.addEventListener("click", () => {
    toggleSpeech(
      "guide",
      btnSpeakGuide,
      "Detener voz",
      EASY_INSTRUCTIONS_SPEECH,
      easyNotice
    );
  });

  btnSpeakResult?.addEventListener("click", () => {
    if (!lastPlainVerdict) return;
    toggleSpeech(
      "result",
      btnSpeakResult,
      "Detener voz",
      lastPlainVerdict.spokenScript,
      easyShareNotice
    );
  });

  btnShareFamily?.addEventListener("click", () => {
    if (!lastPlainVerdict) return;
    copyToClipboard(
      lastPlainVerdict.familyShareText,
      easyShareNotice,
      "Aviso sencillo copiado. Puedes pegarlo en WhatsApp para ayudar a tu familiar."
    );
  });

  btnCopyEasyLink?.addEventListener("click", () => {
    let easyUrl = "?modo=facil";
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("modo", "facil");
      easyUrl = u.toString();
    } catch {
      // Fallback
    }
    copyToClipboard(
      easyUrl,
      easyNotice,
      "Enlace directo del Modo Sencillo copiado. Compártelo por WhatsApp a tus padres o abuelos."
    );
  });

  btnSeeTechDetails?.addEventListener("click", () => {
    const text = (easyInput?.value || "").trim();
    applyAppMode("technical");
    if (text) onOpenTechnicalWithText?.(text);
  });

  btnToggleContrast?.addEventListener("click", () => {
    applyContrast(!document.body.classList.contains("high-contrast-dark"));
  });

  textScaleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTextScale(btn.getAttribute("data-text-scale") || "normal");
    });
  });

  // Restaurar preferencias guardadas
  try {
    if (localStorage.getItem(STORAGE_CONTRAST) === "1") applyContrast(true);
    const savedScale = localStorage.getItem(STORAGE_TEXT_SCALE);
    if (savedScale) applyTextScale(savedScale);
  } catch {
    // Ignorar
  }

  applyAppMode(activeMode, { updateUrl: false });

  return { applyAppMode };
}
