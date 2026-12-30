/**
 * Estación 04 · Herramientas Forenses Ciudadanas:
 * - Validador matemático de Cédula y RUC del Ecuador (Módulo 10 / 11).
 * - Inspector binario local de comprobantes JPEG / PNG (cabeceras EXIF / XMP / chunks tEXt).
 * - Escáner local de códigos QR (Anti-Quishing) sin abrir enlaces.
 */

import { analyzeInput, defangUrl } from "./analyzer.js";
import { validateEcuadorId } from "./ec_id_validator.js";
import { buildPlainVerdict } from "./easy_mode.js";
import { clearEl, createEl, hideNotice, showNotice } from "./safe_dom.js";

export const EDITOR_SIGNATURES = [
  "photoshop",
  "adobe",
  "canva",
  "picsart",
  "gimp",
  "snapseed",
  "lightroom",
  "illustrator",
  "figma",
  "photopea",
  "capcut",
  "inshot",
  "pixelmator",
  "affinity",
  "corel",
  "paint.net"
];

/**
 * Inspecciona cabeceras binarias de un JPEG o PNG en memoria local (0 bytes enviados).
 */
export function inspectImageBytes(uint8, fileName, fileSize, lastModified) {
  const bytes = uint8 instanceof Uint8Array ? uint8 : new Uint8Array(uint8 || []);
  const isPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const format = isPng ? "PNG" : isJpeg ? "JPEG" : "Otro formato de imagen";

  const limit = Math.min(bytes.length, 180000);
  let asciiChunks = "";
  for (let i = 0; i < limit; i++) {
    const b = bytes[i];
    asciiChunks += b >= 32 && b <= 126 ? String.fromCharCode(b) : " ";
  }
  const lower = asciiChunks.toLowerCase();
  const detectedEditors = EDITOR_SIGNATURES.filter((sig) => lower.includes(sig));
  const exifDates = Array.from(
    new Set(asciiChunks.match(/\b20\d{2}:\d{2}:\d{2}\s\d{2}:\d{2}:\d{2}\b/g) || [])
  ).slice(0, 3);

  let dims = "Detectable al cargar";
  if (isPng && bytes.length >= 24) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    dims = `${view.getUint32(16)} × ${view.getUint32(20)} px`;
  }

  const warnings = [];
  if (detectedEditors.length > 0) {
    warnings.push(
      `Se encontraron rastros de software de edición en los metadatos binarios: ${detectedEditors.join(", ").toUpperCase()}.`
    );
  }
  if (exifDates.length > 1) {
    warnings.push(`Existen múltiples marcas de fecha internas (${exifDates.join(" / ")}), posible re-guardado.`);
  }
  if (isJpeg && !lower.includes("exif") && !lower.includes("jfif")) {
    warnings.push("Imagen JPEG sin cabeceras estándar (frecuente al exportar desde editores o reenviar por mensajería).");
  }

  return {
    fileName: String(fileName || "comprobante"),
    format,
    sizeKb: `${((Number(fileSize) || bytes.length) / 1024).toFixed(1)} KB`,
    dims,
    modified: lastModified ? new Date(lastModified).toLocaleString("es-EC") : "No informada",
    detectedEditors,
    exifDates,
    warnings
  };
}

/**
 * Construye en memoria un encabezado PNG válido con metadatos de Photoshop/Canva para demostración.
 */
export function buildTamperedDemoPngBytes() {
  const header = [
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x04, 0x38, 0x00, 0x00, 0x07, 0x80
  ];
  const metaBytes = Array.from(
    "tEXtSoftware\0Adobe Photoshop 2026 / Canva Export 2026:12:28 14:22:10",
    (ch) => ch.charCodeAt(0)
  );
  return new Uint8Array([...header, ...metaBytes]);
}

export function initForensics({ rules, officialDomains }) {
  // 1) Validador Cédula y RUC EC
  const ecIdInput = document.getElementById("ecIdInput");
  const idResultBox = document.getElementById("idResultBox");

  function runIdValidation(val) {
    const clean = String(val || "").trim();
    if (ecIdInput) ecIdInput.value = clean;
    const r = validateEcuadorId(clean);
    clearEl(idResultBox);
    const box = createEl("div", {
      className: `verdict-monument verdict-flush ${r.valid ? "verdict-bajo" : "verdict-critico"}`
    });
    box.appendChild(
      createEl("div", {
        className: "verdict-kicker",
        text: r.valid ? "ESTRUCTURA MATEMÁTICA VÁLIDA" : "NÚMERO INVÁLIDO / POSIBLE INVENCIÓN"
      })
    );
    box.appendChild(createEl("h3", { className: "verdict-word", text: r.valid ? r.type : "No válido en Ecuador" }));
    box.appendChild(createEl("p", { className: "mt-2", text: r.reason }));
    if (r.provincia) {
      box.appendChild(
        createEl("table", { className: "tech-table mt-3" }, [
          createEl("tr", {}, [createEl("th", { text: "Provincia de emisión" }), createEl("td", { className: "mono", text: r.provincia })]),
          r.estab ? createEl("tr", {}, [createEl("th", { text: "Establecimiento RUC" }), createEl("td", { className: "mono", text: r.estab })]) : null,
          createEl("tr", {}, [
            createEl("th", { text: "Nota preventiva" }),
            createEl("td", { text: "Validez matemática no prueba identidad real: nunca transfieras solo por ver una foto de cédula." })
          ])
        ])
      );
    }
    idResultBox?.appendChild(box);
  }

  document.getElementById("btnValidateId")?.addEventListener("click", () => runIdValidation(ecIdInput?.value));
  document.querySelectorAll("[data-id-sample]").forEach((b) => {
    b.addEventListener("click", () => runIdValidation(b.getAttribute("data-id-sample")));
  });

  // 2) Inspector binario de comprobantes
  const receiptOut = document.getElementById("receiptResultOut");
  function renderReceiptReport(report) {
    clearEl(receiptOut);
    const suspicious = report.detectedEditors.length > 0;
    const card = createEl("div", { className: `verdict-monument ${suspicious ? "verdict-critico" : "verdict-precaucion"}` }, [
      createEl("div", {
        className: "verdict-kicker",
        text: suspicious ? "ALERTA · RASTRO DE EDICIÓN DETECTADO" : "SIN FIRMA DE EDITOR CONOCIDO (IGUAL VERIFICA TU SALDO)"
      }),
      createEl("h3", {
        className: "verdict-word",
        text: suspicious ? "Comprobante posiblemente editado." : "Sin rastro de editor en metadatos."
      }),
      createEl("p", {
        className: "mt-2",
        text: "Regla de oro para negocios en Ecuador: WhatsApp puede borrar metadatos al reenviar imágenes. Nunca entregues mercadería hasta ver el dinero acreditado en tu propia app bancaria."
      }),
      createEl("table", { className: "tech-table mt-3" }, [
        createEl("tr", {}, [createEl("th", { text: "Archivo analizado" }), createEl("td", { className: "mono", text: report.fileName })]),
        createEl("tr", {}, [createEl("th", { text: "Formato / Tamaño" }), createEl("td", { className: "mono", text: `${report.format} · ${report.sizeKb} · ${report.dims}` })]),
        createEl("tr", {}, [
          createEl("th", { text: "Editores detectados" }),
          createEl("td", { className: "mono", text: report.detectedEditors.length ? report.detectedEditors.join(", ").toUpperCase() : "Ninguno en cabeceras" })
        ]),
        createEl("tr", {}, [
          createEl("th", { text: "Fechas internas EXIF" }),
          createEl("td", { className: "mono", text: report.exifDates.length ? report.exifDates.join(" | ") : "No presentes" })
        ])
      ])
    ]);
    if (report.warnings.length) {
      card.appendChild(createEl("ul", { className: "plain-reasons mt-3" }, report.warnings.map((w) => createEl("li", { text: `— ${w}` }))));
    }
    receiptOut?.appendChild(card);
    receiptOut?.classList.remove("hidden");
  }

  document.getElementById("receiptFileInput")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    renderReceiptReport(inspectImageBytes(new Uint8Array(buf), file.name, file.size, file.lastModified));
  });

  document.getElementById("btnReceiptTamperedDemo")?.addEventListener("click", () => {
    renderReceiptReport(inspectImageBytes(buildTamperedDemoPngBytes(), "comprobante-deuna-editado.png", 148200, Date.now()));
  });

  // 3) Escáner QR Anti-Quishing
  const qrVideo = document.getElementById("qrVideo");
  const qrStatus = document.getElementById("qrStatusNotice");
  const qrOut = document.getElementById("qrAnalysisOut");
  const btnStopQr = document.getElementById("btnStopQrCam");
  let qrStream = null;
  let qrRaf = null;

  function stopQrCamera() {
    if (qrRaf) cancelAnimationFrame(qrRaf);
    qrRaf = null;
    if (qrStream) qrStream.getTracks().forEach((t) => t.stop());
    qrStream = null;
    qrVideo?.classList.add("hidden");
    btnStopQr?.classList.add("hidden");
  }

  function handleQrPayload(payload) {
    stopQrCamera();
    showNotice(qrStatus, `QR decodificado localmente sin abrir el enlace: ${defangUrl(payload)}`);
    const analysis = analyzeInput(payload, rules, officialDomains);
    const plain = buildPlainVerdict(analysis);
    clearEl(qrOut);
    qrOut?.appendChild(
      createEl("div", { className: `verdict-monument verdict-${analysis.risk_level}` }, [
        createEl("div", { className: "verdict-kicker", text: `DIAGNÓSTICO DE QR · ${plain.badge}` }),
        createEl("h3", { className: "verdict-word", text: plain.headline }),
        createEl("p", { className: "mono small mt-2", text: `Destino desarmado: ${defangUrl(payload)}` }),
        createEl("ul", { className: "plain-reasons mt-3" }, plain.reasons.map((r) => createEl("li", { text: `— ${r}` })))
      ])
    );
    qrOut?.classList.remove("hidden");
  }

  document.getElementById("btnStartQrCam")?.addEventListener("click", async () => {
    hideNotice(qrStatus);
    if (!("BarcodeDetector" in window)) {
      showNotice(
        qrStatus,
        "Tu navegador actual no expone BarcodeDetector nativo. Puedes probar «Simular QR falso de multa ANT» o usar Chrome en Android."
      );
      return;
    }
    try {
      qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (qrVideo) {
        qrVideo.srcObject = qrStream;
        await qrVideo.play();
        qrVideo.classList.remove("hidden");
      }
      btnStopQr?.classList.remove("hidden");
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!qrStream || !qrVideo) return;
        try {
          const codes = await detector.detect(qrVideo);
          if (codes.length && codes[0].rawValue) {
            handleQrPayload(codes[0].rawValue);
            return;
          }
        } catch {
          // Seguir intentando
        }
        qrRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      showNotice(qrStatus, "No se pudo acceder a la cámara (permiso denegado o sin cámara disponible).");
    }
  });

  btnStopQr?.addEventListener("click", stopQrCamera);

  document.getElementById("qrImageInput")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!("BarcodeDetector" in window)) {
      showNotice(qrStatus, "Este navegador no tiene BarcodeDetector nativo para decodificar la imagen.");
      return;
    }
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const codes = await detector.detect(await createImageBitmap(file));
      if (codes.length && codes[0].rawValue) handleQrPayload(codes[0].rawValue);
      else showNotice(qrStatus, "No se encontró ningún código QR legible en esa imagen.");
    } catch {
      showNotice(qrStatus, "No se pudo leer la imagen del QR.");
    }
  });

  document.getElementById("btnQrDemo")?.addEventListener("click", () => {
    handleQrPayload("Multa ANT urgente: pague hoy para evitar embargo en https://multas-ant-ecuador.xyz/pagar?otp=1");
  });

  return { stopQrCamera };
}
