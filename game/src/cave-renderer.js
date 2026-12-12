// Cave rendering for Lanterndeep.
//
// The static cave (floor, rock walls, moss, puddles, crystals, mushrooms) is
// painted once per level onto an off-screen canvas, so each frame is a single
// blit plus the living things. Walls get a bright mossy top edge wherever
// they meet a corridor, which makes the maze readable at a glance and in a
// thumbnail. Pickups, the brass gate, chalk marks and the exit portal are
// drawn per frame so they can sparkle and pulse.

import { TILE_SIZE } from "./level-definitions.js";
import { makeSeededRng } from "./maze-generator.js";

function tileHash(x, y, seed) {
  let h = seed ^ Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function renderStaticCave(tiles, tint, seed) {
  const width = tiles[0].length * TILE_SIZE;
  const height = tiles.length * TILE_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const rng = makeSeededRng(seed ^ 0x9e3779b9);

  // Deep background so wall gaps never show through.
  ctx.fillStyle = "#0a2e38";
  ctx.fillRect(0, 0, width, height);

  for (let ty = 0; ty < tiles.length; ty += 1) {
    for (let tx = 0; tx < tiles[0].length; tx += 1) {
      const px = tx * TILE_SIZE;
      const py = ty * TILE_SIZE;
      if (tiles[ty][tx] === 0) {
        drawFloorTile(ctx, tiles, tx, ty, px, py, tint, seed);
      } else {
        drawWallTile(ctx, tiles, tx, ty, px, py, tint, seed);
      }
    }
  }

  drawCaveDecorations(ctx, tiles, rng);
  return canvas;
}

function isFloor(tiles, x, y) {
  return (
    x >= 0 &&
    y >= 0 &&
    x < tiles[0].length &&
    y < tiles.length &&
    tiles[y][x] === 0
  );
}

function drawFloorTile(ctx, tiles, tx, ty, px, py, tint, seed) {
  const checker = (tx + ty) % 2 === 0;
  ctx.fillStyle = checker ? tint.floor : tint.floorAlt;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

  // Worn stone slabs.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.16)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px + 1.5, py + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  ctx.beginPath();
  ctx.moveTo(px + 2, py + TILE_SIZE - 3);
  ctx.lineTo(px + TILE_SIZE - 3, py + TILE_SIZE - 3);
  ctx.stroke();

  // Pebbles and grit, fixed per tile.
  for (let i = 0; i < 5; i += 1) {
    const rx = tileHash(tx * 7 + i, ty * 11 + i, seed);
    const ry = tileHash(tx * 13 + i, ty * 5 + i, seed ^ 0x51ab);
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(
      px + 5 + rx * (TILE_SIZE - 10),
      py + 5 + ry * (TILE_SIZE - 10),
      1.6 + rx * 2.6,
      1.2 + ry * 1.8,
      rx * 3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Occasional crack.
  if (tileHash(tx, ty, seed ^ 0xc0ffee) < 0.16) {
    ctx.strokeStyle = "rgba(0, 0, 0, 0.32)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    let cx = px + 8 + tileHash(tx, ty, seed ^ 1) * 12;
    let cy = py + 6;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s += 1) {
      cx += (tileHash(tx + s, ty, seed ^ 2) - 0.35) * 12;
      cy += TILE_SIZE / 4.4;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Shallow puddle catching the light.
  if (tileHash(tx, ty, seed ^ 0xbeef) < 0.07) {
    const puddle = ctx.createRadialGradient(
      px + TILE_SIZE / 2,
      py + TILE_SIZE / 2,
      2,
      px + TILE_SIZE / 2,
      py + TILE_SIZE / 2,
      TILE_SIZE * 0.42,
    );
    puddle.addColorStop(0, "rgba(150, 220, 235, 0.34)");
    puddle.addColorStop(0.75, "rgba(90, 170, 200, 0.18)");
    puddle.addColorStop(1, "rgba(90, 170, 200, 0)");
    ctx.fillStyle = puddle;
    ctx.beginPath();
    ctx.ellipse(px + TILE_SIZE / 2, py + TILE_SIZE / 2, TILE_SIZE * 0.42, TILE_SIZE * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft shadow where floor meets rock, so corridors feel carved.
  const shadow = "rgba(0, 0, 0, 0.34)";
  ctx.fillStyle = shadow;
  if (!isFloor(tiles, tx, ty - 1)) ctx.fillRect(px, py, TILE_SIZE, 7);
  if (!isFloor(tiles, tx, ty + 1)) ctx.fillRect(px, py + TILE_SIZE - 7, TILE_SIZE, 7);
  if (!isFloor(tiles, tx - 1, ty)) ctx.fillRect(px, py, 7, TILE_SIZE);
  if (!isFloor(tiles, tx + 1, ty)) ctx.fillRect(px + TILE_SIZE - 7, py, 7, TILE_SIZE);
}

function drawWallTile(ctx, tiles, tx, ty, px, py, tint, seed) {
  const touchesFloor =
    isFloor(tiles, tx + 1, ty) ||
    isFloor(tiles, tx - 1, ty) ||
    isFloor(tiles, tx, ty + 1) ||
    isFloor(tiles, tx, ty - 1);

  const gradient = ctx.createLinearGradient(px, py, px, py + TILE_SIZE);
  gradient.addColorStop(0, tint.wallTop);
  gradient.addColorStop(0.32, tint.wall);
  gradient.addColorStop(1, "#123f3a");
  ctx.fillStyle = gradient;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

  if (!touchesFloor) {
    // Buried rock: keep it dark and quiet so corridors pop.
    ctx.fillStyle = "rgba(2, 20, 26, 0.55)";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    return;
  }

  // Stone block seams.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.24)";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  const seamY = py + TILE_SIZE * (0.36 + tileHash(tx, ty, seed ^ 7) * 0.28);
  ctx.beginPath();
  ctx.moveTo(px + 2, seamY);
  ctx.lineTo(px + TILE_SIZE - 2, seamY);
  ctx.stroke();
  const seamX = px + TILE_SIZE * (0.3 + tileHash(tx, ty, seed ^ 8) * 0.4);
  ctx.beginPath();
  ctx.moveTo(seamX, py + 2);
  ctx.lineTo(seamX, seamY);
  ctx.stroke();

  // Bright mossy lip on the side facing a corridor: the readability trick.
  ctx.fillStyle = "#8fe3b0";
  if (isFloor(tiles, tx, ty + 1)) ctx.fillRect(px, py + TILE_SIZE - 6, TILE_SIZE, 6);
  if (isFloor(tiles, tx, ty - 1)) ctx.fillRect(px, py, TILE_SIZE, 5);
  if (isFloor(tiles, tx + 1, ty)) ctx.fillRect(px + TILE_SIZE - 6, py, 6, TILE_SIZE);
  if (isFloor(tiles, tx - 1, ty)) ctx.fillRect(px, py, 6, TILE_SIZE);

  // Moss clumps and tiny flowers.
  for (let i = 0; i < 4; i += 1) {
    const rx = tileHash(tx * 3 + i, ty * 17 + i, seed ^ 0x7055);
    const ry = tileHash(tx * 19 + i, ty * 3 + i, seed ^ 0x9a11);
    ctx.fillStyle = i === 0 ? "rgba(120, 230, 160, 0.5)" : "rgba(46, 130, 96, 0.55)";
    ctx.beginPath();
    ctx.ellipse(px + 6 + rx * (TILE_SIZE - 12), py + 6 + ry * (TILE_SIZE - 12), 5 + rx * 6, 3.4 + ry * 4, rx * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tileHash(tx, ty, seed ^ 0xf10) < 0.2) {
    const fx = px + 10 + tileHash(tx, ty, seed ^ 3) * (TILE_SIZE - 20);
    const fy = py + 10 + tileHash(tx, ty, seed ^ 4) * (TILE_SIZE - 20);
    ctx.fillStyle = "#ffd7ec";
    for (let p = 0; p < 5; p += 1) {
      const angle = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(angle) * 3.4, fy + Math.sin(angle) * 3.4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffc95e";
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging vines from walls above corridors.
  if (isFloor(tiles, tx, ty + 1) && tileHash(tx, ty, seed ^ 0x111e) < 0.34) {
    ctx.strokeStyle = "rgba(70, 170, 110, 0.8)";
    ctx.lineWidth = 2;
    for (let v = 0; v < 3; v += 1) {
      const vx = px + 8 + v * 14 + tileHash(tx + v, ty, seed ^ 5) * 6;
      const length = 12 + tileHash(tx, ty + v, seed ^ 6) * 16;
      ctx.beginPath();
      ctx.moveTo(vx, py + TILE_SIZE - 4);
      ctx.quadraticCurveTo(vx + 3, py + TILE_SIZE + length * 0.6, vx - 2, py + TILE_SIZE + length);
      ctx.stroke();
      ctx.fillStyle = "rgba(110, 220, 150, 0.9)";
      ctx.beginPath();
      ctx.ellipse(vx - 2, py + TILE_SIZE + length, 3.6, 2.2, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCaveDecorations(ctx, tiles, rng) {
  for (let ty = 1; ty < tiles.length - 1; ty += 1) {
    for (let tx = 1; tx < tiles[0].length - 1; tx += 1) {
      if (tiles[ty][tx] !== 0) continue;
      const nearWall =
        !isFloor(tiles, tx + 1, ty) ||
        !isFloor(tiles, tx - 1, ty) ||
        !isFloor(tiles, tx, ty + 1) ||
        !isFloor(tiles, tx, ty - 1);
      if (!nearWall) continue;
      const roll = rng();
      const px = tx * TILE_SIZE;
      const py = ty * TILE_SIZE;
      if (roll < 0.055) {
        drawGlowMushrooms(ctx, px + 10 + rng() * 8, py + TILE_SIZE - 10);
      } else if (roll < 0.095) {
        drawCrystalCluster(ctx, px + TILE_SIZE - 12, py + 12 + rng() * 8, rng);
      }
    }
  }
}

function drawGlowMushrooms(ctx, x, y) {
  for (const [dx, dy, size] of [[0, 0, 7], [10, 3, 5], [-8, 4, 4.4]]) {
    ctx.fillStyle = "#e8f6ee";
    ctx.fillRect(x + dx - 1.6, y + dy - size * 0.7, 3.2, size * 0.8);
    const cap = ctx.createRadialGradient(x + dx, y + dy - size * 0.8, 1, x + dx, y + dy - size * 0.8, size + 5);
    cap.addColorStop(0, "rgba(140, 255, 220, 0.95)");
    cap.addColorStop(0.6, "rgba(50, 200, 180, 0.85)");
    cap.addColorStop(1, "rgba(50, 200, 180, 0.15)");
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(x + dx, y + dy - size * 0.7, size, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(x + dx - size * 0.35, y + dy - size * 1.05, 1.5, 0, Math.PI * 2);
    ctx.arc(x + dx + size * 0.3, y + dy - size * 0.95, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrystalCluster(ctx, x, y, rng) {
  const colors = ["#8fe8ff", "#5fc9e8", "#c9a8ff"];
  for (let i = 0; i < 3; i += 1) {
    const height = 12 + rng() * 13;
    const lean = (rng() - 0.5) * 10;
    const baseX = x + (i - 1) * 7;
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(baseX - 4.4, y + 8);
    ctx.lineTo(baseX + lean, y + 8 - height);
    ctx.lineTo(baseX + 4.4, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(baseX + lean, y + 8 - height);
    ctx.lineTo(baseX, y + 8);
    ctx.stroke();
  }
}

// ---- Per-frame actors ------------------------------------------------------

export function drawGem(ctx, x, y, timeSeconds, phase = 0) {
  const bob = Math.sin(timeSeconds * 2.6 + phase) * 3.4;
  const spin = Math.abs(Math.cos(timeSeconds * 2.2 + phase)) * 0.55 + 0.45;
  ctx.save();
  ctx.translate(x, y + bob);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  halo.addColorStop(0, "rgba(80, 255, 220, 0.4)");
  halo.addColorStop(1, "rgba(80, 255, 220, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(spin, 1);
  const body = ctx.createLinearGradient(0, -15, 0, 16);
  body.addColorStop(0, "#b8fff0");
  body.addColorStop(0.45, "#2ee6c8");
  body.addColorStop(1, "#0d9488");
  ctx.fillStyle = body;
  ctx.strokeStyle = "#065f56";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(11, -4);
  ctx.lineTo(0, 16);
  ctx.lineTo(-11, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-11, -4);
  ctx.lineTo(11, -4);
  ctx.moveTo(0, -15);
  ctx.lineTo(0, 16);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(-3.6, -8, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOilFlask(ctx, x, y, timeSeconds) {
  const bob = Math.sin(timeSeconds * 2.2 + x * 0.05) * 2.4;
  ctx.save();
  ctx.translate(x, y + bob);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
  halo.addColorStop(0, "rgba(255, 190, 90, 0.42)");
  halo.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  // Glass body.
  ctx.fillStyle = "rgba(190, 235, 245, 0.5)";
  ctx.strokeStyle = "#bfe9f2";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -13);
  ctx.lineTo(4, -13);
  ctx.lineTo(4, -6);
  ctx.quadraticCurveTo(12, -1, 12, 7);
  ctx.quadraticCurveTo(12, 16, 0, 16);
  ctx.quadraticCurveTo(-12, 16, -12, 7);
  ctx.quadraticCurveTo(-12, -1, -4, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Golden oil inside.
  ctx.fillStyle = "#f5a623";
  ctx.beginPath();
  ctx.moveTo(-9.5, 4 + Math.sin(timeSeconds * 3 + x) * 1.2);
  ctx.quadraticCurveTo(0, 1.5, 9.5, 4);
  ctx.quadraticCurveTo(10, 13.5, 0, 13.8);
  ctx.quadraticCurveTo(-10, 13.5, -9.5, 4);
  ctx.fill();
  // Cork and shine.
  ctx.fillStyle = "#a9743a";
  ctx.fillRect(-4.6, -17, 9.2, 5);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(-5.6, 1, 2, 5.4, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHeartPickup(ctx, x, y, timeSeconds) {
  const bob = Math.sin(timeSeconds * 3) * 3;
  const beat = 1 + Math.max(0, Math.sin(timeSeconds * 4.4)) * 0.14;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(beat, beat);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  halo.addColorStop(0, "rgba(255, 120, 160, 0.42)");
  halo.addColorStop(1, "rgba(255, 120, 160, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.bezierCurveTo(-17, 0, -13, -14, -5.4, -14);
  ctx.bezierCurveTo(-1.6, -14, 0, -10.6, 0, -8);
  ctx.bezierCurveTo(0, -10.6, 1.6, -14, 5.4, -14);
  ctx.bezierCurveTo(13, -14, 17, 0, 0, 13);
  ctx.closePath();
  const body = ctx.createLinearGradient(0, -14, 0, 14);
  body.addColorStop(0, "#ff8fab");
  body.addColorStop(1, "#e0245e");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#8f1d3f";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(-5.6, -7.6, 3.2, 2.1, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBrassKey(ctx, x, y, timeSeconds) {
  const bob = Math.sin(timeSeconds * 2.8) * 3.2;
  const tilt = Math.sin(timeSeconds * 1.9) * 0.22;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(tilt);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
  halo.addColorStop(0, "rgba(255, 214, 110, 0.5)");
  halo.addColorStop(1, "rgba(255, 214, 110, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8b34b";
  ctx.fillStyle = "#e8b34b";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-10, 0, 8.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2.4, 0);
  ctx.lineTo(19, 0);
  ctx.stroke();
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(13, 8.6);
  ctx.moveTo(19, 0);
  ctx.lineTo(19, 10.6);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 246, 210, 0.9)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-10, 0, 8.4, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
}

export function drawLockedGate(ctx, x, y, openFraction, timeSeconds) {
  // x, y = centre of the gate tile. Bars slide down as openFraction -> 1.
  const half = TILE_SIZE / 2;
  ctx.save();
  ctx.translate(x, y);
  // Stone frame.
  ctx.fillStyle = "#54432a";
  ctx.fillRect(-half, -half, 8, TILE_SIZE);
  ctx.fillRect(half - 8, -half, 8, TILE_SIZE);
  ctx.fillStyle = "#6b5636";
  ctx.fillRect(-half, -half, TILE_SIZE, 8);
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-half + 0.8, -half + 0.8, TILE_SIZE - 1.6, TILE_SIZE - 1.6);

  const sink = openFraction * (TILE_SIZE - 12);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-half + 8, -half + 8, TILE_SIZE - 16, TILE_SIZE - 16);
  ctx.clip();
  ctx.translate(0, sink);
  // Iron bars with brass tips.
  for (let i = 0; i < 4; i += 1) {
    const barX = -half + 12 + i * 8.4;
    const barGradient = ctx.createLinearGradient(barX, 0, barX + 5, 0);
    barGradient.addColorStop(0, "#7d8b94");
    barGradient.addColorStop(0.5, "#d7e3ea");
    barGradient.addColorStop(1, "#5d6b74");
    ctx.fillStyle = barGradient;
    ctx.fillRect(barX, -half + 8, 5, TILE_SIZE - 14);
    ctx.fillStyle = "#e8b34b";
    ctx.beginPath();
    ctx.moveTo(barX - 0.6, half - 6);
    ctx.lineTo(barX + 2.5, half - 0.5);
    ctx.lineTo(barX + 5.6, half - 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#46545e";
  ctx.fillRect(-half + 8, -4, TILE_SIZE - 16, 6);
  ctx.fillRect(-half + 8, half - 16, TILE_SIZE - 16, 5);
  ctx.restore();

  if (openFraction < 0.5) {
    // Padlock, gently swinging.
    const swing = Math.sin(timeSeconds * 2.4) * 0.09;
    ctx.save();
    ctx.translate(0, 2);
    ctx.rotate(swing);
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -6, 7.4, Math.PI, Math.PI * 2);
    ctx.stroke();
    const lockGradient = ctx.createLinearGradient(0, -6, 0, 14);
    lockGradient.addColorStop(0, "#ffd166");
    lockGradient.addColorStop(1, "#c9821e");
    ctx.fillStyle = lockGradient;
    ctx.beginPath();
    ctx.roundRect(-10, -6, 20, 19, 4);
    ctx.fill();
    ctx.strokeStyle = "#8a5a12";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#5c3a14";
    ctx.beginPath();
    ctx.arc(0, 2.4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-1.7, 2.4, 3.4, 6);
    ctx.restore();
  }
  ctx.restore();
}

export function drawChalkMark(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "rgba(246, 242, 223, 0.92)";
  ctx.lineWidth = 4.6;
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 2;
  const s = 11;
  ctx.beginPath();
  ctx.moveTo(-s, -s + 2);
  ctx.quadraticCurveTo(0, -2, s, s - 1);
  ctx.moveTo(s, -s);
  ctx.quadraticCurveTo(1, 1, -s + 1, s);
  ctx.stroke();
  ctx.restore();
}

export function drawExitPortal(ctx, x, y, timeSeconds) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(timeSeconds * 2.6) * 0.05;

  // Stone ring with moss and runes.
  ctx.fillStyle = "#3d6b5e";
  ctx.strokeStyle = "#1d4438";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8fe3b0";
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * 29 * pulse, Math.sin(angle) * 29 * pulse, 5.4, 3.4, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  // Swirling golden doorway.
  const doorway = ctx.createRadialGradient(0, 0, 2, 0, 0, 24 * pulse);
  doorway.addColorStop(0, "#fff7dd");
  doorway.addColorStop(0.45, "#ffd166");
  doorway.addColorStop(0.85, "#f4841f");
  doorway.addColorStop(1, "#b85c10");
  ctx.fillStyle = doorway;
  ctx.beginPath();
  ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 255, 240, 0.75)";
  ctx.lineWidth = 3;
  for (let arm = 0; arm < 3; arm += 1) {
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.08) {
      const angle = arm * ((Math.PI * 2) / 3) + t * 3.6 + timeSeconds * 1.8;
      const radius = 3 + t * 21 * pulse;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Rune ticks around the ring.
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 - timeSeconds * 0.24;
    const inner = 34 * pulse;
    const outer = 40 * pulse;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();
}
