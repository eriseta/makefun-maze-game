// Heads-up display and full-screen panels for Lanterndeep: the always-on
// run readouts (level, timer, steps, gems, score, hearts, lantern oil,
// compass pulses), the title screen, pause, level-complete statistics with
// a star rating, victory and game-over panels. Everything is drawn with
// canvas shapes and text so it stays crisp and asset-free.

import { roundRectPath } from "./minimap.js";

export const HUD_HEIGHT = 66;

export function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes + ":" + String(rest).padStart(2, "0");
}

function pill(ctx, x, y, width, height, fill) {
  ctx.fillStyle = fill;
  roundRectPath(ctx, x, y, width, height, height / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 217, 138, 0.5)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -2, -8, -11, -3.4, -11);
  ctx.bezierCurveTo(-1, -11, 0, -8.6, 0, -6.6);
  ctx.bezierCurveTo(0, -8.6, 1, -11, 3.4, -11);
  ctx.bezierCurveTo(8, -11, 11, -2, 0, 7);
  ctx.closePath();
  ctx.fillStyle = filled ? "#ef476f" : "rgba(120, 140, 150, 0.35)";
  ctx.fill();
  ctx.strokeStyle = filled ? "#8f1d3f" : "rgba(160, 180, 190, 0.5)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (filled) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    ctx.beginPath();
    ctx.ellipse(-3.6, -6.4, 2.2, 1.5, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGemIcon(ctx, x, y, size, color = "#2ee6c8") {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(6, 60, 55, 0.8)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.78, -size * 0.2);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.78, -size * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.beginPath();
  ctx.moveTo(-size * 0.78, -size * 0.2);
  ctx.lineTo(size * 0.78, -size * 0.2);
  ctx.moveTo(0, -size);
  ctx.lineTo(0, size);
  ctx.stroke();
  ctx.restore();
}

function drawClockIcon(ctx, x, y, radius) {
  ctx.save();
  ctx.fillStyle = "#ffe9b8";
  ctx.strokeStyle = "#8a5a12";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#5c3a14";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - radius * 0.62);
  ctx.moveTo(x, y);
  ctx.lineTo(x + radius * 0.5, y + radius * 0.28);
  ctx.stroke();
  ctx.restore();
}

// state: { levelIndex, levelName, totalLevels, elapsedSeconds, steps,
//          gemsCollected, gemsTotal, score, hearts, maxHearts,
//          oilFraction, oilSeconds, compassPulses, hasKey, needsKey,
//          muted }
export function drawHud(ctx, width, state, timeSeconds) {
  ctx.save();
  const bar = ctx.createLinearGradient(0, 0, 0, HUD_HEIGHT);
  bar.addColorStop(0, "rgba(7, 42, 52, 0.96)");
  bar.addColorStop(1, "rgba(5, 30, 38, 0.92)");
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, width, HUD_HEIGHT);
  ctx.fillStyle = "#c9973f";
  ctx.fillRect(0, HUD_HEIGHT - 3, width, 3);

  ctx.textBaseline = "middle";

  // Level badge.
  pill(ctx, 14, 11, 292, 44, "rgba(16, 84, 96, 0.9)");
  ctx.fillStyle = "#ffd98a";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("DESCENT " + (state.levelIndex + 1) + " / " + state.totalLevels, 30, 26);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText(state.levelName, 30, 45);

  // Timer, steps, gems, score.
  const stats = [
    { label: "TIME", value: formatTime(state.elapsedSeconds), icon: "clock" },
    { label: "STEPS", value: String(state.steps), icon: "steps" },
    { label: "GEMS", value: state.gemsCollected + " / " + state.gemsTotal, icon: "gem" },
    { label: "SCORE", value: String(state.score), icon: "star" },
  ];
  let x = 322;
  for (const stat of stats) {
    pill(ctx, x, 11, 128, 44, "rgba(9, 52, 64, 0.9)");
    if (stat.icon === "clock") drawClockIcon(ctx, x + 24, 33, 12);
    if (stat.icon === "gem") drawGemIcon(ctx, x + 24, 33, 11);
    if (stat.icon === "steps") {
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath();
      ctx.ellipse(x + 19, 28, 5, 8, 0.25, 0, Math.PI * 2);
      ctx.ellipse(x + 30, 39, 5, 8, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stat.icon === "star") {
      ctx.fillStyle = "#ffc95e";
      ctx.font = "bold 24px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("★", x + 24, 34);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#9fd8d2";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText(stat.label, x + 44, 24);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 21px Georgia, serif";
    ctx.fillText(stat.value, x + 44, 43);
    x += 138;
  }

  // Hearts, oil and compass on the right.
  const rightX = width - 372;
  pill(ctx, rightX, 11, 358, 44, "rgba(9, 52, 64, 0.9)");
  for (let i = 0; i < state.maxHearts; i += 1) {
    drawHeart(ctx, rightX + 26 + i * 30, 34, 24, i < state.hearts);
  }

  // Lantern oil bar: the resource wrong turns burn.
  const oilX = rightX + 122;
  ctx.fillStyle = "#9fd8d2";
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("LANTERN OIL", oilX, 22);
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  roundRectPath(ctx, oilX, 30, 108, 15, 7);
  ctx.fill();
  const oilWidth = 104 * Math.max(0, Math.min(1, state.oilFraction));
  const lowOil = state.oilFraction < 0.22;
  const oilGradient = ctx.createLinearGradient(oilX, 0, oilX + 128, 0);
  if (lowOil && Math.floor(timeSeconds * 3) % 2 === 0) {
    oilGradient.addColorStop(0, "#e4572e");
    oilGradient.addColorStop(1, "#ff8c42");
  } else {
    oilGradient.addColorStop(0, "#f4841f");
    oilGradient.addColorStop(1, "#ffd166");
  }
  ctx.fillStyle = oilGradient;
  if (oilWidth > 4) {
    roundRectPath(ctx, oilX + 2, 32, oilWidth, 11, 5);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText(Math.ceil(state.oilSeconds) + "s", oilX + 114, 38);

  // Compass pulses + key state.
  const compassX = rightX + 292;
  ctx.strokeStyle = "#ffd98a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(compassX, 33, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(compassX, 23);
  ctx.lineTo(compassX + 4.4, 33);
  ctx.lineTo(compassX - 4.4, 33);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(compassX, 43);
  ctx.lineTo(compassX + 4.4, 33);
  ctx.lineTo(compassX - 4.4, 33);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("×" + state.compassPulses, compassX + 17, 34);

  if (state.needsKey) {
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillStyle = state.hasKey ? "#ffd166" : "rgba(200, 220, 220, 0.65)";
    ctx.fillText(state.hasKey ? "brass key held — to the gate!" : "find the brass key", width - 330, HUD_HEIGHT + 20);
  }

  ctx.restore();
}

// Transient centre-top message ("The gate is locked!", "+38s oil", ...).
export function drawBanner(ctx, width, text, alpha) {
  if (!text || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = "bold 26px Georgia, serif";
  const textWidth = ctx.measureText(text).width;
  const boxWidth = textWidth + 52;
  const boxX = (width - boxWidth) / 2;
  const boxY = HUD_HEIGHT + 16;
  ctx.fillStyle = "rgba(6, 34, 42, 0.92)";
  roundRectPath(ctx, boxX, boxY, boxWidth, 50, 25);
  ctx.fill();
  ctx.strokeStyle = "#ffc95e";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = "#ffe9b8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, boxY + 26);
  ctx.restore();
}

function panel(ctx, width, height, boxWidth, boxHeight) {
  ctx.save();
  ctx.fillStyle = "rgba(2, 14, 20, 0.62)";
  ctx.fillRect(0, 0, width, height);
  const x = (width - boxWidth) / 2;
  const y = (height - boxHeight) / 2;
  const gradient = ctx.createLinearGradient(x, y, x, y + boxHeight);
  gradient.addColorStop(0, "#0d4453");
  gradient.addColorStop(1, "#072c38");
  ctx.fillStyle = gradient;
  roundRectPath(ctx, x, y, boxWidth, boxHeight, 26);
  ctx.fill();
  ctx.strokeStyle = "#ffc95e";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 201, 94, 0.35)";
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, x + 9, y + 9, boxWidth - 18, boxHeight - 18, 20);
  ctx.stroke();
  ctx.restore();
  return { x, y };
}

function centredText(ctx, width, text, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, y);
}

export function drawTitleScreen(ctx, width, height, timeSeconds) {
  ctx.save();
  ctx.fillStyle = "rgba(2, 14, 20, 0.52)";
  ctx.fillRect(0, 0, width, height);

  // Lantern glow behind the title.
  const glow = ctx.createRadialGradient(width / 2, 190, 10, width / 2, 190, 420);
  glow.addColorStop(0, "rgba(255, 190, 90, 0.45)");
  glow.addColorStop(1, "rgba(255, 170, 60, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  centredText(ctx, width, "✦  a maze of moss, oil and wisps  ✦", 84, "italic 23px Georgia, serif", "#bfe8e0");
  ctx.shadowColor = "rgba(255, 170, 60, 0.75)";
  ctx.shadowBlur = 36;
  centredText(ctx, width, "LANTERNDEEP", 158, "bold 104px Georgia, serif", "#ffe9b8");
  ctx.shadowBlur = 0;
  centredText(
    ctx,
    width,
    "Carry your light through six drowned labyrinths. Chart the map as you walk,",
    228,
    "22px Georgia, serif",
    "#ffffff",
  );
  centredText(
    ctx,
    width,
    "gather gems, find the brass key, dodge the wisps — and mind your oil.",
    258,
    "22px Georgia, serif",
    "#ffffff",
  );

  // Instructions panel, drawn without dimming the title above it.
  const boxWidth = 780;
  const boxHeight = 244;
  const boxX = (width - boxWidth) / 2;
  const boxY = 292;
  const gradient = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxHeight);
  gradient.addColorStop(0, "rgba(13, 68, 83, 0.96)");
  gradient.addColorStop(1, "rgba(7, 44, 56, 0.96)");
  ctx.fillStyle = gradient;
  roundRectPath(ctx, boxX, boxY, boxWidth, boxHeight, 24);
  ctx.fill();
  ctx.strokeStyle = "#ffc95e";
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 201, 94, 0.35)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, boxX + 9, boxY + 9, boxWidth - 18, boxHeight - 18, 18);
  ctx.stroke();

  const lines = [
    ["Move", "WASD / arrow keys · Shift to hurry (burns oil faster)"],
    ["Walk to", "click or tap any corridor and the bearer pathfinds there"],
    ["Compass", "Space — a pulse points to the exit and marks it on your map"],
    ["Chalk", "Q — mark a dead end so you never waste oil there twice"],
    ["Danger", "wisps sting for a heart and +10s · darkness shrinks as oil dies"],
  ];
  ctx.textBaseline = "middle";
  lines.forEach(([label, text], i) => {
    const y = boxY + 42 + i * 41;
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillStyle = "#ffc95e";
    ctx.textAlign = "right";
    ctx.fillText(label, width / 2 - 238, y);
    ctx.font = "20px Georgia, serif";
    ctx.fillStyle = "#eaf6f2";
    ctx.textAlign = "left";
    ctx.fillText(text, width / 2 - 218, y);
  });

  const pulse = 0.72 + Math.sin(timeSeconds * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  centredText(ctx, width, "Press ENTER or click to descend", height - 92, "bold 30px Georgia, serif", "#ffd166");
  ctx.globalAlpha = 1;
  centredText(ctx, width, "six descents · every run timed and counted · sound on for drips and chimes", height - 52, "italic 17px Georgia, serif", "#9fd8d2");
  ctx.restore();
}

export function drawPauseScreen(ctx, width, height) {
  panel(ctx, width, height, 520, 300);
  centredText(ctx, width, "Paused", height / 2 - 92, "bold 54px Georgia, serif", "#ffe3a1");
  centredText(ctx, width, "The lantern waits, patient as stone.", height / 2 - 34, "italic 20px Georgia, serif", "#cfe8e2");
  centredText(ctx, width, "P / Esc — resume", height / 2 + 26, "bold 23px Georgia, serif", "#ffffff");
  centredText(ctx, width, "R — restart this descent", height / 2 + 66, "23px Georgia, serif", "#eaf6f2");
  centredText(ctx, width, "M — mute", height / 2 + 104, "23px Georgia, serif", "#eaf6f2");
}

function drawStars(ctx, cx, cy, earned) {
  for (let i = 0; i < 3; i += 1) {
    const x = cx + (i - 1) * 86;
    const size = i === 1 ? 40 : 32;
    ctx.save();
    ctx.translate(x, cy);
    ctx.beginPath();
    for (let p = 0; p < 10; p += 1) {
      const radius = p % 2 === 0 ? size : size * 0.46;
      const angle = -Math.PI / 2 + (p / 10) * Math.PI * 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (i < earned) {
      const gradient = ctx.createLinearGradient(0, -size, 0, size);
      gradient.addColorStop(0, "#ffe9a8");
      gradient.addColorStop(1, "#f5a623");
      ctx.fillStyle = gradient;
      ctx.shadowColor = "rgba(255, 190, 80, 0.8)";
      ctx.shadowBlur = 22;
    } else {
      ctx.fillStyle = "rgba(140, 165, 170, 0.35)";
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = i < earned ? "#8a5a12" : "rgba(180, 200, 205, 0.6)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }
}

// stats: { title, subtitle, timeSeconds, parSeconds, steps, gemsCollected,
//          gemsTotal, chartedPercent, score, stars, footer }
export function drawLevelComplete(ctx, width, height, stats) {
  panel(ctx, width, height, 680, 560);
  const top = height / 2 - 280;
  centredText(ctx, width, stats.title, top + 62, "bold 52px Georgia, serif", "#ffe3a1");
  centredText(ctx, width, stats.subtitle, top + 106, "italic 21px Georgia, serif", "#9fd8d2");
  drawStars(ctx, width / 2, top + 172, stats.stars);

  const rows = [
    ["Time", formatTime(stats.timeSeconds) + "   (par " + formatTime(stats.parSeconds) + ")"],
    ["Steps taken", String(stats.steps)],
    ["Gems gathered", stats.gemsCollected + " / " + stats.gemsTotal],
    ["Cave charted", stats.chartedPercent + "%"],
    ["Score", String(stats.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = top + 248 + i * 46;
    ctx.font = "22px Georgia, serif";
    ctx.fillStyle = "#cfe8e2";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(label, width / 2 - 26, y);
    ctx.font = "bold 25px Georgia, serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.fillText(value, width / 2 + 6, y);
  });

  centredText(ctx, width, stats.footer, top + 510, "bold 26px Georgia, serif", "#ffd166");
}

export function drawGameOver(ctx, width, height, stats) {
  panel(ctx, width, height, 640, 470);
  const top = height / 2 - 235;
  centredText(ctx, width, "The light goes out…", top + 74, "bold 50px Georgia, serif", "#ffb59d");
  centredText(ctx, width, stats.reason, top + 124, "italic 21px Georgia, serif", "#cfe8e2");
  centredText(ctx, width, "Descent reached:  " + stats.levelName, top + 196, "24px Georgia, serif", "#ffffff");
  centredText(ctx, width, "Time survived:  " + formatTime(stats.timeSeconds), top + 240, "24px Georgia, serif", "#ffffff");
  centredText(ctx, width, "Gems gathered:  " + stats.gemsCollected + " / " + stats.gemsTotal, top + 284, "24px Georgia, serif", "#ffffff");
  centredText(ctx, width, "Score:  " + stats.score, top + 328, "bold 27px Georgia, serif", "#ffd166");
  centredText(ctx, width, "Press ENTER to try the descent again", top + 404, "bold 25px Georgia, serif", "#ffe3a1");
}
