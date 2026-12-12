// The lantern-bearer: continuous movement with circle-vs-rock collision,
// a bobbing walk cycle, a swinging lantern and a teal cloak. Movement is
// resolved one axis at a time so the player slides along walls instead of
// sticking to them, which keeps tight corridors feeling fair.

import { PLAYER_RADIUS, RUN_SPEED, TILE_SIZE, WALK_SPEED } from "./level-definitions.js";

export class Player {
  constructor(tileX, tileY) {
    this.x = (tileX + 0.5) * TILE_SIZE;
    this.y = (tileY + 0.5) * TILE_SIZE;
    this.radius = PLAYER_RADIUS;
    this.facing = 1; // 1 = right, -1 = left
    this.walkPhase = 0;
    this.moving = false;
    this.running = false;
    this.invulnerableSeconds = 0;
    this.knockbackX = 0;
    this.knockbackY = 0;
    this.lastTileX = tileX;
    this.lastTileY = tileY;
  }

  get tileX() {
    return Math.floor(this.x / TILE_SIZE);
  }

  get tileY() {
    return Math.floor(this.y / TILE_SIZE);
  }

  // `isSolid(tileX, tileY)` decides collision (rock, locked gate, bounds).
  // Returns true when the player entered a new tile (a counted step).
  update(dt, direction, running, isSolid) {
    this.running = running && direction !== null;
    this.moving = direction !== null;
    if (this.invulnerableSeconds > 0) this.invulnerableSeconds -= dt;

    let velocityX = this.knockbackX;
    let velocityY = this.knockbackY;
    this.knockbackX *= Math.max(0, 1 - dt * 7);
    this.knockbackY *= Math.max(0, 1 - dt * 7);

    if (direction) {
      const speed = running ? RUN_SPEED : WALK_SPEED;
      velocityX += direction.x * speed;
      velocityY += direction.y * speed;
      if (direction.x !== 0) this.facing = direction.x > 0 ? 1 : -1;
      this.walkPhase += dt * (running ? 13 : 9.5);
    }

    this.moveAxis(velocityX * dt, 0, isSolid);
    this.moveAxis(0, velocityY * dt, isSolid);

    const enteredNewTile = this.tileX !== this.lastTileX || this.tileY !== this.lastTileY;
    this.lastTileX = this.tileX;
    this.lastTileY = this.tileY;
    return enteredNewTile;
  }

  moveAxis(deltaX, deltaY, isSolid) {
    if (deltaX === 0 && deltaY === 0) return;
    const nextX = this.x + deltaX;
    const nextY = this.y + deltaY;
    const r = this.radius;
    const corners = [
      [nextX - r, nextY - r],
      [nextX + r, nextY - r],
      [nextX - r, nextY + r],
      [nextX + r, nextY + r],
      [nextX, nextY - r],
      [nextX, nextY + r],
      [nextX - r, nextY],
      [nextX + r, nextY],
    ];
    for (const [cx, cy] of corners) {
      if (isSolid(Math.floor(cx / TILE_SIZE), Math.floor(cy / TILE_SIZE))) {
        return; // blocked on this axis; the other axis may still slide
      }
    }
    this.x = nextX;
    this.y = nextY;
  }

  applyKnockback(fromX, fromY, strength = 330) {
    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const length = Math.hypot(dx, dy) || 1;
    this.knockbackX = (dx / length) * strength;
    this.knockbackY = (dy / length) * strength;
  }

  lanternPosition(timeSeconds) {
    const swing = this.moving ? Math.sin(this.walkPhase) * 5 : Math.sin(timeSeconds * 1.7) * 2;
    return {
      x: this.x + this.facing * 20,
      y: this.y + 8 + swing * 0.45,
    };
  }

  draw(ctx, cameraX, cameraY, timeSeconds) {
    const screenX = this.x - cameraX;
    const screenY = this.y - cameraY;
    const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 3.4 : Math.sin(timeSeconds * 2) * 0.8;

    // Blinking while invulnerable after a wisp sting.
    if (this.invulnerableSeconds > 0 && Math.floor(timeSeconds * 12) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }

    // Soft shadow.
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.ellipse(screenX, screenY + 17, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots stepping under the cloak.
    const step = this.moving ? Math.sin(this.walkPhase) * 8 : 0;
    ctx.fillStyle = "#4a2f1d";
    ctx.beginPath();
    ctx.ellipse(screenX - 7 + step * 0.7, screenY + 16, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(screenX + 7 - step * 0.7, screenY + 16, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Teal cloak with a golden hem, swaying as it walks.
    const sway = this.moving ? Math.sin(this.walkPhase) * 2.4 : Math.sin(timeSeconds * 1.6) * 1.2;
    const cloakGradient = ctx.createLinearGradient(screenX, screenY - 16 - bob, screenX, screenY + 18);
    cloakGradient.addColorStop(0, "#1b8a94");
    cloakGradient.addColorStop(0.65, "#0f5f6e");
    cloakGradient.addColorStop(1, "#093f4c");
    ctx.fillStyle = cloakGradient;
    ctx.beginPath();
    ctx.moveTo(screenX - 15 + sway, screenY + 17);
    ctx.quadraticCurveTo(screenX - 17, screenY - 4 - bob, screenX - 8, screenY - 13 - bob);
    ctx.quadraticCurveTo(screenX, screenY - 19 - bob, screenX + 8, screenY - 13 - bob);
    ctx.quadraticCurveTo(screenX + 17, screenY - 4 - bob, screenX + 15 + sway, screenY + 17);
    ctx.quadraticCurveTo(screenX + sway, screenY + 21, screenX - 15 + sway, screenY + 17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#e8b34b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(screenX - 14 + sway, screenY + 15.5);
    ctx.quadraticCurveTo(screenX + sway, screenY + 19.5, screenX + 14 + sway, screenY + 15.5);
    ctx.stroke();

    // Scarf.
    ctx.fillStyle = "#e4572e";
    ctx.beginPath();
    ctx.ellipse(screenX, screenY - 11 - bob, 10.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(screenX - this.facing * 13, screenY - 11 - bob, 6, 12 + Math.sin(timeSeconds * 3) * 2);

    // Head with a determined little face.
    ctx.fillStyle = "#f2c79b";
    ctx.beginPath();
    ctx.arc(screenX, screenY - 19 - bob, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a2417";
    ctx.beginPath();
    ctx.arc(screenX, screenY - 23 - bob, 10.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    ctx.fillRect(screenX - 10.5, screenY - 24 - bob, 21, 4);
    ctx.fillStyle = "#1d130c";
    ctx.beginPath();
    ctx.arc(screenX + this.facing * 4 - 3.4, screenY - 18 - bob, 1.7, 0, Math.PI * 2);
    ctx.arc(screenX + this.facing * 4 + 3.4, screenY - 18 - bob, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(232, 120, 90, 0.55)";
    ctx.beginPath();
    ctx.arc(screenX - 6.5, screenY - 14.5 - bob, 2.6, 0, Math.PI * 2);
    ctx.arc(screenX + 6.5, screenY - 14.5 - bob, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Arm reaching out with the lantern.
    const lantern = this.lanternPosition(timeSeconds);
    const lanternScreenX = lantern.x - cameraX;
    const lanternScreenY = lantern.y - cameraY - bob * 0.4;
    ctx.strokeStyle = "#0f5f6e";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(screenX + this.facing * 9, screenY - 6 - bob);
    ctx.lineTo(lanternScreenX - this.facing * 3, lanternScreenY - 8);
    ctx.stroke();
    ctx.fillStyle = "#f2c79b";
    ctx.beginPath();
    ctx.arc(lanternScreenX - this.facing * 3, lanternScreenY - 8, 3.6, 0, Math.PI * 2);
    ctx.fill();

    this.drawLantern(ctx, lanternScreenX, lanternScreenY, timeSeconds);
    ctx.globalAlpha = 1;
  }

  drawLantern(ctx, x, y, timeSeconds) {
    const flicker = 0.9 + Math.sin(timeSeconds * 11) * 0.06 + Math.sin(timeSeconds * 23.7) * 0.04;
    // Halo.
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 46 * flicker);
    halo.addColorStop(0, "rgba(255, 214, 130, 0.55)");
    halo.addColorStop(0.5, "rgba(255, 170, 70, 0.18)");
    halo.addColorStop(1, "rgba(255, 150, 50, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 46 * flicker, 0, Math.PI * 2);
    ctx.fill();
    // Handle and cap.
    ctx.strokeStyle = "#5c3a14";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y - 13, 6, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#8a5a1e";
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 9);
    ctx.lineTo(x + 9, y - 9);
    ctx.lineTo(x + 6, y - 14);
    ctx.lineTo(x - 6, y - 14);
    ctx.closePath();
    ctx.fill();
    // Glass and flame.
    ctx.fillStyle = "rgba(255, 226, 160, 0.92)";
    ctx.fillRect(x - 7, y - 9, 14, 17);
    const flame = ctx.createRadialGradient(x, y + 1, 1, x, y + 1, 9 * flicker);
    flame.addColorStop(0, "#fff7dd");
    flame.addColorStop(0.45, "#ffd166");
    flame.addColorStop(1, "#f4841f");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 4.6 * flicker, 7.4 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    // Frame.
    ctx.strokeStyle = "#5c3a14";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x - 7, y - 9, 14, 17);
    ctx.fillStyle = "#8a5a1e";
    ctx.fillRect(x - 8.5, y + 8, 17, 3.6);
  }
}
