// Lantern lighting for Lanterndeep.
//
// The cave is drawn fully lit, then a darkness sheet is laid over it with a
// warm radial hole punched around the lantern. The hole shrinks as oil burns
// down, so the shrinking light itself is the oil gauge you feel. Extra glow
// sources (exit portal, wisps, gems) punch smaller, dimmer holes so goals
// shimmer at the edge of sight. A faint ambient level keeps the maze layout
// just readable in screenshots and at a glance, while the lit circle stays
// the star.

export class LanternLighting {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.sheet = document.createElement("canvas");
    this.sheet.width = width;
    this.sheet.height = height;
    this.sheetCtx = this.sheet.getContext("2d");
  }

  // Light radius in pixels for a given oil fraction (0..1), with flicker.
  static radiusForOil(oilFraction, timeSeconds) {
    const base = 148 + 272 * Math.pow(Math.max(0, Math.min(1, oilFraction)), 0.72);
    const flicker = 1 + Math.sin(timeSeconds * 9.3) * 0.016 + Math.sin(timeSeconds * 23.1) * 0.011;
    return base * flicker;
  }

  // glows: [{x, y, radius, strength}] in screen coordinates; the first entry
  // is the lantern itself. ambient: 0..1 darkness far from any light.
  drawDarkness(ctx, glows, ambient = 0.86) {
    const sheet = this.sheetCtx;
    sheet.save();
    sheet.globalCompositeOperation = "source-over";
    sheet.clearRect(0, 0, this.width, this.height);
    sheet.fillStyle = "rgba(3, 18, 26, " + ambient + ")";
    sheet.fillRect(0, 0, this.width, this.height);

    sheet.globalCompositeOperation = "destination-out";
    for (const glow of glows) {
      const gradient = sheet.createRadialGradient(
        glow.x,
        glow.y,
        glow.radius * 0.08,
        glow.x,
        glow.y,
        glow.radius,
      );
      gradient.addColorStop(0, "rgba(0, 0, 0, " + glow.strength + ")");
      gradient.addColorStop(0.55, "rgba(0, 0, 0, " + glow.strength * 0.82 + ")");
      gradient.addColorStop(0.85, "rgba(0, 0, 0, " + glow.strength * 0.34 + ")");
      gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      sheet.fillStyle = gradient;
      sheet.beginPath();
      sheet.arc(glow.x, glow.y, glow.radius, 0, Math.PI * 2);
      sheet.fill();
    }
    sheet.restore();
    ctx.drawImage(this.sheet, 0, 0);
  }

  // Warm colour wash inside the lantern circle, drawn additively after the
  // darkness so stone near the flame turns amber.
  drawWarmWash(ctx, x, y, radius) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const gradient = ctx.createRadialGradient(x, y, 4, x, y, radius);
    gradient.addColorStop(0, "rgba(255, 176, 72, 0.30)");
    gradient.addColorStop(0.5, "rgba(255, 150, 55, 0.13)");
    gradient.addColorStop(1, "rgba(255, 130, 40, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Golden beam rising from the exit portal so the goal reads instantly.
  drawExitBeam(ctx, x, y, timeSeconds, strength = 1) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sway = Math.sin(timeSeconds * 1.4) * 7;
    const beam = ctx.createLinearGradient(x, y, x + sway, y - 330);
    beam.addColorStop(0, "rgba(255, 214, 110, " + 0.5 * strength + ")");
    beam.addColorStop(0.6, "rgba(255, 186, 80, " + 0.2 * strength + ")");
    beam.addColorStop(1, "rgba(255, 170, 60, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 6);
    ctx.lineTo(x + sway - 9, y - 330);
    ctx.lineTo(x + sway + 9, y - 330);
    ctx.lineTo(x + 26, y + 6);
    ctx.closePath();
    ctx.fill();

    const halo = ctx.createRadialGradient(x, y, 4, x, y, 118);
    halo.addColorStop(0, "rgba(255, 226, 150, " + 0.55 * strength + ")");
    halo.addColorStop(0.55, "rgba(255, 190, 90, " + 0.22 * strength + ")");
    halo.addColorStop(1, "rgba(255, 170, 60, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawVignette(ctx) {
    const gradient = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      Math.min(this.width, this.height) * 0.42,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72,
    );
    gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, "rgba(1, 10, 16, 0.5)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
