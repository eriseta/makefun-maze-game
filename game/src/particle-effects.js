// Lightweight particle system: lantern embers, gem sparkles, portal motes,
// wisp trails, chalk dust and celebratory bursts. Particles live in world
// coordinates and are drawn additively so they glow against the dark cave.

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  spawn({ x, y, vx = 0, vy = 0, life = 0.8, size = 3, color = "#ffd98a", gravity = 0, drag = 0 }) {
    if (this.particles.length > 900) this.particles.splice(0, 60);
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life,
      maxLife: life,
      size,
      color,
      gravity,
      drag,
    });
  }

  burst(x, y, { count = 18, color = "#ffd98a", speed = 130, life = 0.7, size = 3.4, gravity = 60 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.3 + Math.random() * 0.9);
      this.spawn({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - speed * 0.25,
        life: life * (0.6 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.9),
        color,
        gravity,
        drag: 1.6,
      });
    }
  }

  ring(x, y, { count = 42, color = "#9fe8ff", speed = 300, life = 0.65 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      this.spawn({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        size: 3,
        color,
        drag: 2.4,
      });
    }
  }

  lanternEmber(x, y) {
    this.spawn({
      x: x + (Math.random() - 0.5) * 10,
      y: y - 6,
      vx: (Math.random() - 0.5) * 16,
      vy: -26 - Math.random() * 30,
      life: 0.9 + Math.random() * 0.7,
      size: 1.6 + Math.random() * 2,
      color: Math.random() < 0.5 ? "#ffca6a" : "#ff9d45",
      drag: 0.4,
    });
  }

  portalMote(x, y, radius) {
    const angle = Math.random() * Math.PI * 2;
    const distance = radius * (0.4 + Math.random() * 0.8);
    this.spawn({
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      vx: -Math.cos(angle) * 22,
      vy: -34 - Math.random() * 26,
      life: 1.1 + Math.random() * 0.8,
      size: 2 + Math.random() * 2.6,
      color: Math.random() < 0.6 ? "#ffe9a8" : "#ffb84d",
      drag: 0.2,
    });
  }

  wispTrail(x, y, color) {
    this.spawn({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 12,
      vy: 12 + Math.random() * 18,
      life: 0.55 + Math.random() * 0.4,
      size: 2.4 + Math.random() * 3,
      color,
      drag: 1,
    });
  }

  chalkDust(x, y) {
    for (let i = 0; i < 10; i += 1) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 26,
        vx: (Math.random() - 0.5) * 30,
        vy: -8 - Math.random() * 20,
        life: 0.5 + Math.random() * 0.4,
        size: 1.8 + Math.random() * 2,
        color: "#f6f2df",
        drag: 1.2,
      });
    }
  }

  update(dt) {
    const alive = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      if (p.drag > 0) {
        const damp = Math.max(0, 1 - p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      alive.push(p);
    }
    this.particles = alive;
  }

  draw(ctx, cameraX, cameraY) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.particles) {
      const fade = Math.min(1, p.life / (p.maxLife * 0.55));
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cameraX, p.y - cameraY, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  clear() {
    this.particles = [];
  }
}
