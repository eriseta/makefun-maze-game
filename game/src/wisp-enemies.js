// Wisps: pale cave spirits that drift through the corridors. A wisp wanders
// between junctions until the lantern-bearer comes close, then it hunts along
// the corridors (breadth-first pathfinding, recomputed a few times a second).
// A touch stings: one heart and ten seconds of run time are lost.

import { bfsPath } from "./maze-generator.js";
import { TILE_SIZE } from "./level-definitions.js";

const WISP_COLORS = [
  { body: "#bfe9ff", core: "#ffffff", trail: "#7cc7e8", eyes: "#123a52" },
  { body: "#d9c8ff", core: "#ffffff", trail: "#a68ae0", eyes: "#2c1e52" },
  { body: "#b8ffd9", core: "#ffffff", trail: "#6fd3a3", eyes: "#123d2a" },
];

export class Wisp {
  constructor(tileX, tileY, speed, colorIndex, rng) {
    this.x = (tileX + 0.5) * TILE_SIZE;
    this.y = (tileY + 0.5) * TILE_SIZE;
    this.speed = speed;
    this.colors = WISP_COLORS[colorIndex % WISP_COLORS.length];
    this.rng = rng;
    this.path = [];
    this.pathIndex = 0;
    this.repathSeconds = rng() * 0.3;
    this.hunting = false;
    this.phase = rng() * Math.PI * 2;
    this.wanderTarget = null;
  }

  get tileX() {
    return Math.floor(this.x / TILE_SIZE);
  }

  get tileY() {
    return Math.floor(this.y / TILE_SIZE);
  }

  // tiles/blocked describe the cave; playerX/playerY are world coordinates.
  // Returns true on the frame the wisp starts hunting (for the shriek).
  update(dt, tiles, blocked, playerX, playerY, timeSeconds) {
    this.phase += dt * 3.2;
    const distanceToPlayer = Math.hypot(playerX - this.x, playerY - this.y);
    const wasHunting = this.hunting;
    this.hunting = distanceToPlayer < TILE_SIZE * 5.2;

    this.repathSeconds -= dt;
    if (this.repathSeconds <= 0) {
      this.repathSeconds = this.hunting ? 0.28 : 0.9;
      let goalX;
      let goalY;
      if (this.hunting) {
        goalX = Math.floor(playerX / TILE_SIZE);
        goalY = Math.floor(playerY / TILE_SIZE);
      } else {
        if (!this.wanderTarget || this.reachedWanderTarget()) {
          this.wanderTarget = this.pickWanderTile(tiles);
        }
        goalX = this.wanderTarget.x;
        goalY = this.wanderTarget.y;
      }
      const path = bfsPath(tiles, this.tileX, this.tileY, goalX, goalY, blocked);
      if (path && path.length > 1) {
        this.path = path;
        this.pathIndex = 1;
      } else {
        this.path = [];
      }
    }

    if (this.pathIndex < this.path.length) {
      const node = this.path[this.pathIndex];
      const targetX = (node.x + 0.5) * TILE_SIZE;
      const targetY = (node.y + 0.5) * TILE_SIZE;
      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const distance = Math.hypot(dx, dy);
      const speedNow = this.speed * (this.hunting ? 1.22 : 0.72);
      if (distance < 4) {
        this.pathIndex += 1;
      } else {
        this.x += (dx / distance) * speedNow * dt;
        this.y += (dy / distance) * speedNow * dt;
      }
    }

    void timeSeconds;
    return this.hunting && !wasHunting;
  }

  reachedWanderTarget() {
    return (
      this.tileX === this.wanderTarget.x && this.tileY === this.wanderTarget.y
    );
  }

  pickWanderTile(tiles) {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const x = 1 + Math.floor(this.rng() * (tiles[0].length - 2));
      const y = 1 + Math.floor(this.rng() * (tiles.length - 2));
      if (tiles[y][x] === 0) return { x, y };
    }
    return { x: this.tileX, y: this.tileY };
  }

  draw(ctx, cameraX, cameraY, timeSeconds) {
    const x = this.x - cameraX;
    const y = this.y - cameraY + Math.sin(this.phase) * 4;
    const pulse = 1 + Math.sin(timeSeconds * 4 + this.phase) * 0.07;
    const radius = 17 * pulse;

    // Cold halo.
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 58);
    halo.addColorStop(0, "rgba(190, 230, 255, 0.4)");
    halo.addColorStop(1, "rgba(140, 200, 240, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 58, 0, Math.PI * 2);
    ctx.fill();

    // Flame-like body with a wavy tail.
    const bodyGradient = ctx.createRadialGradient(x, y - 6, 2, x, y, radius + 8);
    bodyGradient.addColorStop(0, this.colors.core);
    bodyGradient.addColorStop(0.55, this.colors.body);
    bodyGradient.addColorStop(1, "rgba(160, 210, 240, 0.25)");
    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.moveTo(x, y - radius - 7);
    ctx.quadraticCurveTo(x + radius, y - radius * 0.4, x + radius * 0.82, y + radius * 0.45);
    for (let i = 0; i <= 4; i += 1) {
      const tailX = x + radius * 0.82 - (i / 4) * radius * 1.64;
      const tailY = y + radius * 0.45 + (i % 2 === 0 ? 9 : 1) + Math.sin(this.phase * 2 + i) * 2.5;
      ctx.lineTo(tailX, tailY);
    }
    ctx.quadraticCurveTo(x - radius, y - radius * 0.4, x, y - radius - 7);
    ctx.closePath();
    ctx.fill();

    // Face: sleepy while wandering, hungry while hunting.
    ctx.fillStyle = this.colors.eyes;
    if (this.hunting) {
      ctx.beginPath();
      ctx.ellipse(x - 6, y - 3, 3.1, 4.6, 0.25, 0, Math.PI * 2);
      ctx.ellipse(x + 6, y - 3, 3.1, 4.6, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 4.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x - 3.4, y + 2.4);
      ctx.lineTo(x - 1.4, y + 6.4);
      ctx.lineTo(x + 0.4, y + 2.4);
      ctx.moveTo(x + 1.2, y + 2.4);
      ctx.lineTo(x + 3, y + 6.4);
      ctx.lineTo(x + 4.4, y + 2.4);
      ctx.fill();
    } else {
      ctx.strokeStyle = this.colors.eyes;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x - 6, y - 4, 3.4, Math.PI * 0.15, Math.PI * 0.85);
      ctx.arc(x + 6, y - 4, 3.4, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y + 4, 3, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }

    // Rosy cheeks keep the menace adorable.
    ctx.fillStyle = "rgba(244, 150, 170, 0.6)";
    ctx.beginPath();
    ctx.arc(x - 10.5, y + 3, 3.4, 0, Math.PI * 2);
    ctx.arc(x + 10.5, y + 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}
