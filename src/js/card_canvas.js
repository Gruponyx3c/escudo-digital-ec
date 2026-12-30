/**
 * Generador de tarjeta preventiva PNG (1080x1350) en estética «Latitud 0 · Mitad del Mundo»
 * usando HTML5 Canvas y el logotipo real de ONYXGROUP (reutilizado del DOM, cero redibujo).
 */

const LOGO_CANDIDATES = ["./assets/owl-dark.png", "./assets/onyxgroup-owl.png"];

let cachedLogoPromise = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

function loadOfficialOwlLogo() {
  const domLogo = typeof document !== "undefined" ? document.querySelector("img.brand-owl") : null;
  if (domLogo && domLogo.complete && domLogo.naturalWidth > 0) {
    return Promise.resolve(domLogo);
  }
  if (!cachedLogoPromise) {
    cachedLogoPromise = (async () => {
      for (const src of LOGO_CANDIDATES) {
        try {
          return await loadImage(src);
        } catch {
          // Probar siguiente ruta
        }
      }
      return null;
    })();
  }
  return cachedLogoPromise;
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let lines = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
      lines++;
      if (maxLines && lines >= maxLines) return y;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

/**
 * Renderiza la tarjeta preventiva «Latitud 0 · Mitad del Mundo» (1080x1350) sobre el canvas.
 */
export async function renderWarningCard(canvas, result) {
  const ctx = canvas.getContext("2d");
  const logoImg = await loadOfficialOwlLogo();
  const isDanger = result.risk_level === "critico" || result.risk_level === "alto";
  const accent = isDanger ? "#9E1B1B" : result.risk_level === "precaucion" ? "#C99700" : "#0A3685";

  // Papel calizo andino
  ctx.fillStyle = "#F4F1EA";
  ctx.fillRect(0, 0, 1080, 1350);

  // Filete tricolor constitucional superior (2:1:1)
  ctx.fillStyle = "#C99700";
  ctx.fillRect(0, 0, 540, 16);
  ctx.fillStyle = "#0A3685";
  ctx.fillRect(540, 0, 270, 16);
  ctx.fillStyle = "#9E1B1B";
  ctx.fillRect(810, 0, 270, 16);

  // Coordenadas Mitad del Mundo
  ctx.fillStyle = "#666156";
  ctx.font = "700 19px monospace";
  ctx.fillText("00°00'00\" S · 78°27'21\" W · MITAD DEL MUNDO · ECUADOR", 72, 66);

  ctx.fillStyle = "#D5CFC1";
  ctx.fillRect(72, 86, 936, 2);

  // Masthead con logotipo real ONYXGROUP
  if (logoImg) {
    ctx.drawImage(logoImg, 72, 114, 92, 92);
  }
  ctx.fillStyle = "#141311";
  ctx.font = "800 38px 'Helvetica Neue', Helvetica, Arial, sans-serif";
  ctx.fillText("ESCUDO DIGITAL ECUADOR", 188, 158);
  ctx.fillStyle = "#666156";
  ctx.font = "700 21px monospace";
  ctx.fillText("ONYXGROUP · VERIFICACIÓN LOCAL CIUDADANA", 188, 192);

  // Línea ecuatorial principal
  ctx.fillStyle = "#141311";
  ctx.fillRect(72, 232, 936, 4);

  // Bloque de veredicto sobre papel blanco con filete lateral de riesgo
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(72, 266, 936, 224);
  ctx.fillStyle = accent;
  ctx.fillRect(72, 266, 18, 224);
  ctx.strokeStyle = "#141311";
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 266, 936, 224);

  ctx.fillStyle = accent;
  ctx.font = "800 24px monospace";
  ctx.fillText(`RIESGO ${String(result.risk_level || "bajo").toUpperCase()}`, 120, 320);

  ctx.fillStyle = "#141311";
  ctx.font = "700 58px Georgia, 'Times New Roman', serif";
  ctx.fillText(isDanger ? "Pare. Probable estafa." : "Revisar con cuidado.", 120, 392);

  // Puntaje alineado a la derecha con espaciado preciso para 1, 2 o 3 dígitos
  const scoreStr = String(result.risk_score);
  ctx.font = "600 28px monospace";
  const denomW = ctx.measureText("/100").width;
  const denomX = 974 - denomW;
  ctx.fillStyle = "#666156";
  ctx.fillText("/100", denomX, 394);
  ctx.font = "800 84px monospace";
  const scoreW = ctx.measureText(scoreStr).width;
  ctx.fillStyle = accent;
  ctx.fillText(scoreStr, denomX - scoreW - 8, 394);

  // Escala de 20 segmentos
  const filledTicks = Math.round((Math.max(0, Math.min(100, result.risk_score)) / 100) * 20);
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = i < filledTicks ? accent : "#E2DDD1";
    ctx.fillRect(120 + i * 42, 434, 37, 14);
  }

  // Dominio desarmado
  ctx.fillStyle = "#666156";
  ctx.font = "700 20px monospace";
  ctx.fillText("DIRECCIÓN DETECTADA (DESARMADA / NO ABRIR)", 72, 550);
  ctx.fillStyle = "#141311";
  ctx.font = "700 34px monospace";
  wrapCanvasText(ctx, result.defangedDomain || "sin-url", 72, 600, 936, 44, 2);

  ctx.fillStyle = "#D5CFC1";
  ctx.fillRect(72, 676, 936, 2);

  // Hasta 3 señales clave
  ctx.fillStyle = "#666156";
  ctx.font = "700 20px monospace";
  ctx.fillText("SEÑALES DETECTADAS", 72, 724);

  let y = 780;
  const topSignals = (result.signals || []).slice(0, 3);
  if (topSignals.length === 0) {
    ctx.fillStyle = "#141311";
    ctx.font = "400 28px 'Helvetica Neue', Helvetica, Arial, sans-serif";
    ctx.fillText("Sin señales fuertes de fraude detectadas en este análisis.", 72, y);
  } else {
    topSignals.forEach((sig, i) => {
      ctx.fillStyle = "#666156";
      ctx.font = "700 23px monospace";
      ctx.fillText(String(i + 1).padStart(2, "0"), 72, y);
      ctx.fillStyle = "#141311";
      ctx.font = "500 28px 'Helvetica Neue', Helvetica, Arial, sans-serif";
      y = wrapCanvasText(ctx, sig.detail, 130, y, 878, 39, 3) + 24;
    });
  }

  // Regla de oro ciudadana
  ctx.fillStyle = "#141311";
  ctx.fillRect(72, 1110, 936, 126);
  ctx.fillStyle = "#F4F1EA";
  ctx.font = "800 30px 'Helvetica Neue', Helvetica, Arial, sans-serif";
  ctx.fillText("Nunca entregues OTP, claves ni código dactilar.", 112, 1182);

  // Pie de tarjeta
  const dateLabel = new Date(result.checked_at || Date.now()).toLocaleDateString("es-EC", {
    dateStyle: "medium"
  });
  ctx.fillStyle = "#666156";
  ctx.font = "600 19px monospace";
  ctx.fillText(`LATITUD 0 · ESCUDO DIGITAL ECUADOR · ${dateLabel.toUpperCase()}`, 72, 1296);
}

export function downloadCanvasPng(canvas, filename = "alerta-escudo-digital-ec.png") {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function shareCanvasPng(canvas, onFallback) {
  canvas.toBlob(async (blob) => {
    if (!blob) {
      onFallback("No se pudo generar el archivo PNG.");
      return;
    }
    const file = new File([blob], "alerta-escudo-digital-ec.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: "Alerta Escudo Digital Ecuador",
          text: "Alerta preventiva generada localmente con Escudo Digital Ecuador (ONYXGROUP)."
        });
      } catch (err) {
        if (err?.name !== "AbortError") {
          onFallback("No se pudo compartir directamente. Usa «Descargar PNG».");
        }
      }
    } else {
      onFallback("Tu navegador no soporta compartir archivos directamente. Usa «Descargar PNG».");
    }
  }, "image/png");
}
