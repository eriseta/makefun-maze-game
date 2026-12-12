// The explorer's map: a parchment panel that fills in as the lantern-bearer
// walks. Tiles near the player are inked permanently; unexplored rock stays
// blank parchment. The exit, key and gems appear once seen (or when a compass
// pulse reveals the exit), chalk marks are copied onto the map, and the
// player is a pulsing amber dot. This is the "map that fills in" the whole
// run is judged by, so it stays big, bright and readable.

export class Minimap {
  constructor(tiles) {
    this.tiles = tiles;
    this.tileWidth = tiles[0].length;
    this.tileHeight = tiles.length;
    this.explored = tiles.map((row) => row.map(() => false));
    this.exploredCount = 0;
    this.exitRevealed = false;
  }

  revealAround(tileX, tileY, radiusTiles) {
    const r = Math.ceil(radiusTiles);
    for (let y = tileY - r; y <= tileY + r; y += 1) {
      for (let x = tileX - r; x <= tileX + r; x += 1) {
        if (x < 0 || y < 0 || x >= this.tileWidth || y >= this.tileHeight) continue;
        const dx = x - tileX;
        const dy = y - tileY;
        if (dx * dx + dy * dy > radiusTiles * radiusTiles) continue;
        if (!this.explored[y][x]) {
          this.explored[y][x] = true;
          this.exploredCount += 1;
        }
      }
    }
  }

  revealAll() {
    for (let y = 0; y < this.tileHeight; y += 1) {
      for (let x = 0; x < this.tileWidth; x += 1) {
        if (!this.explored[y][x]) {
          this.explored[y][x] = true;
          this.exploredCount += 1;
        }
      }
    }
  }

  isExplored(tileX, tileY) {
    if (tileX < 0 || tileY < 0 || tileX >= this.tileWidth || tileY >= this.tileHeight) {
      return false;
    }
    return this.explored[tileY][tileX];
  }

  exploredFraction() {
    return this.exploredCount / (this.tileWidth * this.tileHeight);
  }

  // Draws into the rectangle (x, y, width, height) including its frame.
  // markers: { player:{x,y}, exit:{x,y}, key:{x,y}|null, gems:[], chalk:Set,
  //            gate:{x,y,open}|null }
  draw(ctx, x, y, width, height, markers, timeSeconds) {
    // Parchment panel with a wooden frame.
    ctx.save();
    ctx.fillStyle = "rgba(6, 32, 40, 0.88)";
    roundRectPath(ctx, x - 5, y - 5, width + 10, height + 10, 14);
    ctx.fill();
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const parchment = ctx.createLinearGradient(x, y, x, y + height);
    parchment.addColorStop(0, "#f7e8c3");
    parchment.addColorStop(1, "#ecd7a4");
    ctx.fillStyle = parchment;
    roundRectPath(ctx, x, y, width, height, 10);
    ctx.fill();

    ctx.save();
    roundRectPath(ctx, x, y, width, height, 10);
    ctx.clip();

    const scale = Math.min(width / this.tileWidth, height / this.tileHeight);
    const mapW = this.tileWidth * scale;
    const mapH = this.tileHeight * scale;
    const originX = x + (width - mapW) / 2;
    const originY = y + (height - mapH) / 2;

    // Explored rock is inked teal; explored floor stays pale; the unknown is
    // hatched parchment so progress is obvious at a glance.
    for (let ty = 0; ty < this.tileHeight; ty += 1) {
      for (let tx = 0; tx < this.tileWidth; tx += 1) {
        if (!this.explored[ty][tx]) continue;
        ctx.fillStyle = this.tiles[ty][tx] === 1 ? "#175263" : "#fdf3d0";
        ctx.fillRect(originX + tx * scale, originY + ty * scale, scale + 0.6, scale + 0.6);
      }
    }
    ctx.strokeStyle = "rgba(146, 108, 52, 0.35)";
    ctx.lineWidth = 1;
    for (let i = -height; i < width; i += 13) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + height);
      ctx.lineTo(x + i + height, y);
      ctx.stroke();
    }
    // Re-ink explored tiles over the hatching.
    for (let ty = 0; ty < this.tileHeight; ty += 1) {
      for (let tx = 0; tx < this.tileWidth; tx += 1) {
        if (!this.explored[ty][tx]) continue;
        ctx.fillStyle = this.tiles[ty][tx] === 1 ? "#175263" : "#fdf3d0";
        ctx.fillRect(originX + tx * scale, originY + ty * scale, scale + 0.6, scale + 0.6);
      }
    }

    const toMap = (tile) => ({
      x: originX + (tile.x + 0.5) * scale,
      y: originY + (tile.y + 0.5) * scale,
    });

    // Chalk marks.
    ctx.strokeStyle = "#b3402a";
    ctx.lineWidth = Math.max(1.6, scale * 0.32);
    ctx.lineCap = "round";
    for (const key of markers.chalk) {
      const [tx, ty] = key.split(",").map(Number);
      const p = toMap({ x: tx, y: ty });
      const s = scale * 0.34;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - s);
      ctx.lineTo(p.x + s, p.y + s);
      ctx.moveTo(p.x + s, p.y - s);
      ctx.lineTo(p.x - s, p.y + s);
      ctx.stroke();
    }

    // Gems once seen.
    for (const gem of markers.gems) {
      if (gem.taken || !this.isExplored(gem.tileX, gem.tileY)) continue;
      const p = toMap({ x: gem.tileX, y: gem.tileY });
      ctx.fillStyle = "#1fb6a6";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, scale * 0.26), 0, Math.PI * 2);
      ctx.fill();
    }

    // Locked gate.
    if (markers.gate && !markers.gate.open && this.isExplored(markers.gate.x, markers.gate.y)) {
      const p = toMap(markers.gate);
      ctx.fillStyle = "#8a5a1e";
      ctx.fillRect(p.x - scale * 0.5, p.y - scale * 0.5, scale, scale);
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, scale * 0.24), 0, Math.PI * 2);
      ctx.fill();
    }

    // Brass key once seen.
    if (markers.key && !markers.key.taken && this.isExplored(markers.key.tileX, markers.key.tileY)) {
      const p = toMap({ x: markers.key.tileX, y: markers.key.tileY });
      ctx.strokeStyle = "#b97e14";
      ctx.lineWidth = Math.max(1.8, scale * 0.3);
      ctx.beginPath();
      ctx.arc(p.x - scale * 0.16, p.y, scale * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x + scale * 0.12, p.y);
      ctx.lineTo(p.x + scale * 0.52, p.y);
      ctx.stroke();
    }

    // Exit portal: golden star, shown once seen or compass-revealed.
    if (this.exitRevealed || this.isExplored(markers.exit.x, markers.exit.y)) {
      const p = toMap(markers.exit);
      const pulse = 1 + Math.sin(timeSeconds * 4) * 0.18;
      ctx.fillStyle = "#f5a623";
      ctx.strokeStyle = "#8a5a12";
      ctx.lineWidth = 1.4;
      drawStar(ctx, p.x, p.y, Math.max(6, scale * 0.85) * pulse, Math.max(2.6, scale * 0.38) * pulse);
      ctx.fill();
      ctx.stroke();
    }

    // Player dot with a breathing ring.
    const playerPoint = toMap(markers.player);
    ctx.strokeStyle = "rgba(226, 87, 46, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(playerPoint.x, playerPoint.y, Math.max(6, scale * 0.8) + Math.sin(timeSeconds * 4) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#e4572e";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(playerPoint.x, playerPoint.y, Math.max(3.6, scale * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Caption: how much of the cave is charted.
    ctx.fillStyle = "#ffe9b8";
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "charted " + Math.round(this.exploredFraction() * 100) + "%",
      x + width / 2,
      y + height + 24,
    );
    ctx.restore();
  }
}

export function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStar(ctx, cx, cy, outerRadius, innerRadius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
