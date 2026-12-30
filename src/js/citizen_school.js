/**
 * Estación 05 · Escuela Ciudadana («¿Caerías?» 5 casos reales EC)
 * y Generador de Cartel Preventivo A4 Imprimible (1240×1754 PNG con logo oficial ONYXGROUP).
 */

import { clearEl, createEl } from "./safe_dom.js";

export const QUIZ_CASES = [
  {
    text: "«ÚLTIMO AVISO Registro Civil: su cédula caduca hoy. Ingrese su código dactilar en https://registrocivil-renovar.xyz»",
    isScam: true,
    why: "Es ESTAFA. El Registro Civil solo usa registrocivil.gob.ec, jamás .xyz, y nunca pide código dactilar por SMS."
  },
  {
    text: "«De: alertas.sri.devolucion@gmail.com — Tiene una devolución de IVA aprobada de $240. Confirme su clave bancaria aquí.»",
    isScam: true,
    why: "Es ESTAFA. El SRI jamás envía avisos desde @gmail.com ni pide claves bancarias."
  },
  {
    text: "«Puedes revisar las resoluciones oficiales de protección de datos personales entrando manualmente a https://spdp.gob.ec sin entregar claves ni OTP.»",
    isScam: false,
    why: "Es LEGÍTIMO / SEGURO. Usa dominio oficial .gob.ec y no solicita claves ni códigos."
  },
  {
    text: "«Llamada telefónica: Le llamamos de su banco porque hay una compra sospechosa; dícteme el código de 6 números que acaba de llegar a su celular.»",
    isScam: true,
    why: "Es ESTAFA. Ese código de 6 números es tu llave de autorización (OTP): si lo dictas, vacían tu cuenta o roban tu WhatsApp."
  },
  {
    text: "«Comprador por WhatsApp: Ya le transferí por DeUna, aquí le mando la foto del comprobante; entréguele rápido el producto al motorizado.»",
    isScam: true,
    why: "ALTA ALERTA DE ESTAFA. Los comprobantes en imagen se falsifican en segundos. Nunca entregues mercadería hasta ver el saldo acreditado en tu propia app."
  }
];

export function renderPosterA4Canvas(canvas, { owner, phone, owlImg }) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const safeOwner = (owner || "Hogar / Negocio Protegido — Ecuador").trim();
  const safePhone = (phone || "Reverso de tu tarjeta bancaria / Familiar de confianza").trim();

  ctx.fillStyle = "#F4F1EA";
  ctx.fillRect(0, 0, 1240, 1754);
  ctx.fillStyle = "#C99700";
  ctx.fillRect(0, 0, 620, 22);
  ctx.fillStyle = "#0A3685";
  ctx.fillRect(620, 0, 310, 22);
  ctx.fillStyle = "#9E1B1B";
  ctx.fillRect(930, 0, 310, 22);

  ctx.fillStyle = "#666156";
  ctx.font = "700 22px monospace";
  ctx.fillText("00°00'00\" · MITAD DEL MUNDO · ESCUDO DIGITAL ECUADOR (ONYXGROUP)", 80, 82);
  if (owlImg && owlImg.complete && owlImg.naturalWidth > 0) {
    ctx.drawImage(owlImg, 80, 118, 110, 110);
  }
  ctx.fillStyle = "#141311";
  ctx.font = "800 54px Georgia, serif";
  ctx.fillText("4 REGLAS CONTRA ESTAFAS", 218, 174);
  ctx.fillStyle = "#666156";
  ctx.font = "700 24px Helvetica, Arial, sans-serif";
  ctx.fillText(safeOwner.toUpperCase().slice(0, 48), 218, 218);

  ctx.fillStyle = "#141311";
  ctx.fillRect(80, 260, 1080, 5);

  const rules = [
    ["01", "NUNCA ENTREGUES CÓDIGOS", "Ningún banco ni entidad pública pide códigos SMS (OTP), claves ni tu código dactilar por llamada o WhatsApp."],
    ["02", "TRÁMITES DEL ESTADO SOLO EN .GOB.EC", "Desconfía de enlaces .xyz, .com o bit.ly que hablen de cédulas, multas, IESS, SRI o bonos."],
    ["03", "NO CONFÍES EN FOTOS DE TRANSFERENCIAS", "En ventas y negocios, nunca entregues mercadería hasta ver el saldo acreditado en tu propia app bancaria."],
    ["04", "SI TE APURAN O ASUSTAN: CUELGA", "Las amenazas de bloqueo en 24 horas son el truco principal de estafa. Cuelga y verifica tú mismo."]
  ];

  let y = 350;
  rules.forEach(([num, title, body]) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(80, y - 50, 1080, 210);
    ctx.strokeStyle = "#141311";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(80, y - 50, 1080, 210);
    ctx.fillStyle = "#141311";
    ctx.fillRect(80, y - 50, 106, 210);
    ctx.fillStyle = "#F4F1EA";
    ctx.font = "800 52px monospace";
    ctx.fillText(num, 102, y + 72);
    ctx.fillStyle = "#141311";
    ctx.font = "800 32px Helvetica, Arial, sans-serif";
    ctx.fillText(title, 218, y + 12);
    ctx.fillStyle = "#3F3C36";
    ctx.font = "400 26px Helvetica, Arial, sans-serif";
    let line = "";
    let ly = y + 64;
    body.split(" ").forEach((w) => {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 900) {
        ctx.fillText(line, 218, ly);
        line = w;
        ly += 36;
      } else {
        line = test;
      }
    });
    if (line) ctx.fillText(line, 218, ly);
    y += 245;
  });

  ctx.fillStyle = "#141311";
  ctx.fillRect(80, 1360, 1080, 220);
  ctx.fillStyle = "#C99700";
  ctx.font = "800 22px monospace";
  ctx.fillText("TELÉFONO DE CONFIANZA / EMERGENCIA DE ESTE LUGAR:", 120, 1420);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 38px monospace";
  ctx.fillText(safePhone.slice(0, 42), 120, 1485);
  ctx.fillStyle = "#D5CFC1";
  ctx.font = "600 22px monospace";
  ctx.fillText("CANALES REALES: registrocivil.gob.ec · spdp.gob.ec · ecucert.gob.ec · sri.gob.ec", 120, 1545);

  ctx.fillStyle = "#666156";
  ctx.font = "600 20px monospace";
  ctx.fillText("ESCUDO DIGITAL ECUADOR · BY ONYXGROUP · IMPRIMIR Y PEGAR EN LUGAR VISIBLE", 80, 1690);
}

export function initCitizenSchool() {
  const quizStage = document.getElementById("quizStage");
  let qIdx = 0;
  let qScore = 0;

  function renderQuiz() {
    clearEl(quizStage);
    if (qIdx >= QUIZ_CASES.length) {
      quizStage?.appendChild(
        createEl("div", { className: "verdict-monument verdict-bajo" }, [
          createEl("div", { className: "verdict-kicker", text: "ENTRENAMIENTO COMPLETADO" }),
          createEl("h3", { className: "verdict-word", text: `Acertaste ${qScore} de ${QUIZ_CASES.length} casos.` }),
          createEl("p", {
            className: "mt-2",
            text:
              qScore === QUIZ_CASES.length
                ? "Excelente criterio preventivo. Comparte Escudo Digital Ecuador con tus padres o abuelos."
                : "Buen repaso. Recuerda: nunca entregar OTP, revisar .gob.ec y confirmar transferencias dentro de tu app."
          })
        ])
      );
      return;
    }

    const item = QUIZ_CASES[qIdx];
    quizStage?.appendChild(
      createEl("div", { className: "mono small muted", text: `CASO 0${qIdx + 1} DE 0${QUIZ_CASES.length} · PUNTAJE ACTUAL: ${qScore}` })
    );
    quizStage?.appendChild(createEl("div", { className: "quiz-card", text: item.text }));

    const feedbackWrap = createEl("div");
    const bScam = createEl("button", { className: "btn btn-danger", text: "Es una estafa", attrs: { type: "button" } });
    const bReal = createEl("button", { className: "btn", text: "Es real / seguro", attrs: { type: "button" } });

    function answer(pickedScam) {
      bScam.disabled = true;
      bReal.disabled = true;
      const correct = pickedScam === item.isScam;
      if (correct) qScore++;
      clearEl(feedbackWrap);
      const fb = createEl("div", { className: `verdict-monument ${correct ? "verdict-bajo" : "verdict-critico"}` }, [
        createEl("div", { className: "verdict-kicker", text: correct ? "RESPUESTA CORRECTA" : "OJO · AQUÍ ESTABA LA TRAMPA" }),
        createEl("p", { text: item.why })
      ]);
      const nextBtn = createEl("button", {
        className: "btn btn-primary btn-sm mt-3",
        text: qIdx + 1 < QUIZ_CASES.length ? "Siguiente caso →" : "Ver resultado final",
        attrs: { type: "button" }
      });
      nextBtn.addEventListener("click", () => {
        qIdx++;
        renderQuiz();
      });
      fb.appendChild(nextBtn);
      feedbackWrap.appendChild(fb);
    }

    bScam.addEventListener("click", () => answer(true));
    bReal.addEventListener("click", () => answer(false));
    quizStage?.appendChild(createEl("div", { className: "btn-row" }, [bScam, bReal]));
    quizStage?.appendChild(feedbackWrap);
  }

  document.getElementById("btnQuizReset")?.addEventListener("click", () => {
    qIdx = 0;
    qScore = 0;
    renderQuiz();
  });
  renderQuiz();

  // Cartel A4 Imprimible
  const posterCanvas = document.getElementById("posterCanvas");
  const posterOwner = document.getElementById("posterOwner");
  const posterPhone = document.getElementById("posterPhone");
  const owlImg = document.querySelector("img.brand-owl");

  function drawPoster() {
    renderPosterA4Canvas(posterCanvas, {
      owner: posterOwner?.value,
      phone: posterPhone?.value,
      owlImg
    });
  }

  document.getElementById("btnRenderPoster")?.addEventListener("click", drawPoster);
  document.getElementById("btnDownloadPoster")?.addEventListener("click", () => {
    drawPoster();
    if (!posterCanvas) return;
    const a = document.createElement("a");
    a.download = "cartel-a4-escudo-digital-ec.png";
    a.href = posterCanvas.toDataURL("image/png");
    a.click();
  });

  if (owlImg) {
    if (owlImg.complete) drawPoster();
    else owlImg.addEventListener("load", drawPoster, { once: true });
  }
}
