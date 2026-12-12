// Lanterndeep — main game orchestration.
//
// A lantern-bearer descends six procedural cave labyrinths. The map fills in
// as you walk, the run is timed and step-counted, lantern oil burns down so
// wrong turns have a price, wisps hunt in the corridors, and from the third
// descent a brass key and locked gate force a detour. Compass pulses and
// chalk marks are the tools that change your route. Everything is drawn in
// code and every sound is synthesised: no assets, no network.

import {
  bfsDistances,
  bfsPath,
  cellsToTiles,
  deadEndTiles,
  farthestOpenTile,
  generateMaze,
  makeSeededRng,
  shuffleInPlace,
} from "./maze-generator.js";
import {
  GEM_SCORE,
  KEY_SCORE,
  LEVELS,
  OIL_PER_FLASK_SECONDS,
  TILE_SIZE,
  WISP_TIME_PENALTY_SECONDS,
} from "./level-definitions.js";
import { Player } from "./player-controller.js";
import { Wisp } from "./wisp-enemies.js";
import { LanternLighting } from "./lantern-lighting.js";
import { Minimap } from "./minimap.js";
import { ParticleSystem } from "./particle-effects.js";
import { SoundSynth } from "./sound-synth.js";
import { InputControls } from "./input-controls.js";
import {
  drawChalkMark,
  drawBrassKey,
  drawExitPortal,
  drawGem,
  drawHeartPickup,
  drawLockedGate,
  drawOilFlask,
  renderStaticCave,
} from "./cave-renderer.js";
import {
  HUD_HEIGHT,
  drawBanner,
  drawGameOver,
  drawHud,
  drawLevelComplete,
  drawPauseScreen,
  drawTitleScreen,
} from "./hud.js";

const VIEW_WIDTH = 1280;
const VIEW_HEIGHT = 800;
const MAX_HEARTS = 3;

class LanterndeepGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sound = new SoundSynth();
    this.particles = new ParticleSystem();
    this.lighting = new LanternLighting(VIEW_WIDTH, VIEW_HEIGHT);
    this.state = "title";
    this.timeSeconds = 0;
    this.lastFrameMs = null;
    this.bannerText = "";
    this.bannerSeconds = 0;
    this.shotMode = new URLSearchParams(window.location.search).get("shot");
    this.resetRunTotals();
    this.loadLevel(0);
    this.input = new InputControls(canvas, {
      onCompass: () => this.useCompassPulse(),
      onChalk: () => this.toggleChalkMark(),
      onPause: () => this.togglePause(),
      onMute: () => this.toggleMute(),
      onConfirm: () => this.confirm(),
      onRestart: () => this.restartLevel(),
      onCanvasTap: (x, y) => this.handleCanvasTap(x, y),
      onAnyGesture: () => this.sound.ensureStarted(),
    });
    this.wireTouchButtons();
    if (this.shotMode) this.setupShotScene(this.shotMode);
    this.drawFrame();
    requestAnimationFrame((ms) => this.frame(ms));
  }

  resetRunTotals() {
    this.totalTimeSeconds = 0;
    this.totalSteps = 0;
    this.totalGems = 0;
    this.totalGemsPossible = 0;
    this.score = 0;
  }

  wireTouchButtons() {
    const bind = (id, action) => {
      const button = document.getElementById(id);
      if (button) {
        button.addEventListener("click", () => {
          this.sound.ensureStarted();
          action();
        });
      }
    };
    bind("btn-compass", () => this.useCompassPulse());
    bind("btn-chalk", () => this.toggleChalkMark());
    bind("btn-pause", () => this.togglePause());
    bind("btn-mute", () => this.toggleMute());
  }

  // ---- Level construction --------------------------------------------------

  loadLevel(levelIndex) {
    const level = LEVELS[levelIndex];
    this.levelIndex = levelIndex;
    this.level = level;
    const rng = makeSeededRng(level.seed);
    const cells = generateMaze(level.cellsWide, level.cellsHigh, rng, level.braid);
    this.tiles = cellsToTiles(cells);
    this.tileWidth = this.tiles[0].length;
    this.tileHeight = this.tiles.length;
    this.worldWidth = this.tileWidth * TILE_SIZE;
    this.worldHeight = this.tileHeight * TILE_SIZE;
    this.staticCave = renderStaticCave(this.tiles, level.tint, level.seed);

    this.startTile = { x: 1, y: this.tileHeight - 2 };
    const exit = farthestOpenTile(this.tiles, this.startTile.x, this.startTile.y, null);
    this.exitTile = { x: exit.x, y: exit.y };
    this.solutionPath = bfsPath(
      this.tiles,
      this.startTile.x,
      this.startTile.y,
      this.exitTile.x,
      this.exitTile.y,
      null,
    );

    this.gate = null;
    this.keyPickup = null;
    this.hasKey = false;
    if (level.lockedGate) this.placeGateAndKey(rng);

    const reserved = new Set([
      this.startTile.x + "," + this.startTile.y,
      this.exitTile.x + "," + this.exitTile.y,
    ]);
    if (this.gate) reserved.add(this.gate.x + "," + this.gate.y);
    if (this.keyPickup) reserved.add(this.keyPickup.tileX + "," + this.keyPickup.tileY);

    const distances = bfsDistances(this.tiles, this.startTile.x, this.startTile.y, null);
    this.gems = this.scatterPickups(level.gems, rng, reserved, distances, 6);
    this.oilFlasks = this.scatterPickups(level.oilFlasks, rng, reserved, distances, 8);
    this.heartPickup = levelIndex >= 1
      ? this.scatterPickups(1, rng, reserved, distances, 12)[0] || null
      : null;

    this.player = new Player(this.startTile.x, this.startTile.y);
    this.wisps = [];
    for (let i = 0; i < level.wisps; i += 1) {
      const spawn = this.pickWispSpawn(rng, distances);
      if (spawn) {
        this.wisps.push(new Wisp(spawn.x, spawn.y, level.wispSpeed, i, makeSeededRng(level.seed + 777 + i)));
      }
    }

    this.minimap = new Minimap(this.tiles);
    this.chalkMarks = new Set();
    this.hearts = MAX_HEARTS;
    this.oilSeconds = level.startOilSeconds;
    this.compassPulses = level.compassPulses;
    this.compassArrowSeconds = 0;
    this.elapsedSeconds = 0;
    this.steps = 0;
    this.gemsCollected = 0;
    this.gemCombo = 0;
    this.scoreAtLevelStart = this.score;
    this.clickPath = [];
    this.clickPathIndex = 0;
    this.footstepDistance = 0;
    this.gutterSeconds = 0;
    this.gateRattleCooldown = 0;
    this.levelStats = null;
    this.gameOverReason = "";
    this.particles.clear();
    this.cameraX = 0;
    this.cameraY = 0;
    this.snapCameraToPlayer();
    this.revealAroundPlayer();
  }

  placeGateAndKey(rng) {
    const path = this.solutionPath;
    // Try gate spots along the back half of the solution path; keep the first
    // that truly seals the exit (braided loops must not bypass it) while
    // leaving a healthy share of the cave reachable for the key hunt.
    let chosenGate = null;
    for (let fraction = 0.78; fraction >= 0.45; fraction -= 0.04) {
      const index = Math.floor(path.length * fraction);
      const candidate = path[index];
      if (candidate.x % 2 === 1 && candidate.y % 2 === 1) continue;
      const blocked = new Set([candidate.x + "," + candidate.y]);
      const dist = bfsDistances(this.tiles, this.startTile.x, this.startTile.y, blocked);
      if (dist[this.exitTile.y][this.exitTile.x] !== -1) continue;
      let reachable = 0;
      let open = 0;
      for (let y = 0; y < this.tileHeight; y += 1) {
        for (let x = 0; x < this.tileWidth; x += 1) {
          if (this.tiles[y][x] === 0) {
            open += 1;
            if (dist[y][x] !== -1) reachable += 1;
          }
        }
      }
      if (reachable / open < 0.42) continue;
      chosenGate = { x: candidate.x, y: candidate.y, open: false, openFraction: 0, reachableDist: dist };
      break;
    }
    if (!chosenGate) return;
    this.gate = chosenGate;

    // Key: a reachable dead end far from the start, off the solution path if
    // possible, so fetching it is a real detour that burns oil.
    const onPath = new Set(path.map((p) => p.x + "," + p.y));
    const deadEnds = deadEndTiles(this.tiles).filter((tile) => {
      const d = chosenGate.reachableDist[tile.y][tile.x];
      return d > 10 && !(tile.x === this.startTile.x && tile.y === this.startTile.y);
    });
    shuffleInPlace(deadEnds, rng);
    deadEnds.sort((a, b) => {
      const aScore = chosenGate.reachableDist[a.y][a.x] + (onPath.has(a.x + "," + a.y) ? -14 : 14);
      const bScore = chosenGate.reachableDist[b.y][b.x] + (onPath.has(b.x + "," + b.y) ? -14 : 14);
      return bScore - aScore;
    });
    let keyTile = deadEnds[0];
    if (!keyTile) {
      const far = farthestOpenTile(
        this.tiles,
        this.startTile.x,
        this.startTile.y,
        new Set([this.gate.x + "," + this.gate.y]),
      );
      keyTile = { x: far.x, y: far.y };
    }
    this.keyPickup = { tileX: keyTile.x, tileY: keyTile.y, taken: false };
  }

  scatterPickups(count, rng, reserved, distances, minDistance) {
    const deadEnds = shuffleInPlace(deadEndTiles(this.tiles), rng);
    const floorTiles = [];
    for (let y = 1; y < this.tileHeight - 1; y += 1) {
      for (let x = 1; x < this.tileWidth - 1; x += 1) {
        if (this.tiles[y][x] === 0 && x % 2 === 1 && y % 2 === 1) floorTiles.push({ x, y });
      }
    }
    shuffleInPlace(floorTiles, rng);
    const candidates = [...deadEnds, ...floorTiles];
    const placed = [];
    for (const tile of candidates) {
      if (placed.length >= count) break;
      const key = tile.x + "," + tile.y;
      if (reserved.has(key)) continue;
      if (distances[tile.y][tile.x] < minDistance) continue;
      const tooClose = placed.some(
        (p) => Math.abs(p.tileX - tile.x) + Math.abs(p.tileY - tile.y) < 5,
      );
      if (tooClose) continue;
      reserved.add(key);
      placed.push({ tileX: tile.x, tileY: tile.y, taken: false, phase: rng() * Math.PI * 2 });
    }
    return placed;
  }

  pickWispSpawn(rng, distances) {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const x = 1 + Math.floor(rng() * (this.tileWidth - 2));
      const y = 1 + Math.floor(rng() * (this.tileHeight - 2));
      if (this.tiles[y][x] !== 0) continue;
      if (distances[y][x] < 16) continue;
      if (x === this.exitTile.x && y === this.exitTile.y) continue;
      return { x, y };
    }
    return null;
  }

  blockedTiles() {
    if (this.gate && !this.gate.open) {
      return new Set([this.gate.x + "," + this.gate.y]);
    }
    return null;
  }

  isSolid(tileX, tileY) {
    if (tileX < 0 || tileY < 0 || tileX >= this.tileWidth || tileY >= this.tileHeight) {
      return true;
    }
    if (this.tiles[tileY][tileX] === 1) return true;
    if (this.gate && !this.gate.open && tileX === this.gate.x && tileY === this.gate.y) {
      return true;
    }
    return false;
  }

  // ---- Flow control --------------------------------------------------------

  startGame() {
    this.resetRunTotals();
    this.loadLevel(0);
    this.state = "playing";
    this.showBanner("Descent 1 — " + this.level.name + ". Find the golden portal!");
    this.sound.uiClick();
  }

  restartLevel() {
    if (this.state === "title" || this.shotMode) return;
    this.score = this.scoreAtLevelStart;
    const levelIndex = this.levelIndex;
    this.loadLevel(levelIndex);
    this.state = "playing";
    this.showBanner(this.level.name + " — try again, mind the oil.");
    this.sound.uiClick();
  }

  confirm() {
    if (this.shotMode) return;
    if (this.state === "title") this.startGame();
    else if (this.state === "levelComplete") this.advanceLevel();
    else if (this.state === "victory") this.startGame();
    else if (this.state === "gameOver") this.restartLevel();
    else if (this.state === "paused") this.state = "playing";
  }

  advanceLevel() {
    this.loadLevel(this.levelIndex + 1);
    this.state = "playing";
    this.showBanner(
      "Descent " + (this.levelIndex + 1) + " — " + this.level.name +
        (this.gate ? ". A brass gate bars the way…" : ""),
    );
    this.sound.uiClick();
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.sound.uiClick();
    } else if (this.state === "paused") {
      this.state = "playing";
      this.sound.uiClick();
    }
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    const button = document.getElementById("btn-mute");
    if (button) button.textContent = muted ? "🔇 Muted" : "🔊 Sound";
    this.showBanner(muted ? "Sound off" : "Sound on");
  }

  showBanner(text) {
    this.bannerText = text;
    this.bannerSeconds = 3.4;
  }

  completeLevel() {
    const timeBonus = Math.max(0, Math.round((this.level.parSeconds - this.elapsedSeconds) * 5));
    this.score += 250 + timeBonus;
    this.totalTimeSeconds += this.elapsedSeconds;
    this.totalSteps += this.steps;
    this.totalGems += this.gemsCollected;
    this.totalGemsPossible += this.gems.length;
    let stars = 1;
    if (this.elapsedSeconds <= this.level.parSeconds) stars += 1;
    if (this.gemsCollected >= Math.ceil(this.gems.length * 0.7)) stars += 1;
    const isFinal = this.levelIndex === LEVELS.length - 1;
    this.levelStats = {
      title: isFinal ? "You reached the Heart!" : "Descent complete!",
      subtitle: this.level.name + " charted · time bonus +" + timeBonus,
      timeSeconds: isFinal ? this.totalTimeSeconds : this.elapsedSeconds,
      parSeconds: LEVELS.reduce((sum, l) => sum + (isFinal ? l.parSeconds : 0), isFinal ? 0 : this.level.parSeconds),
      steps: isFinal ? this.totalSteps : this.steps,
      gemsCollected: isFinal ? this.totalGems : this.gemsCollected,
      gemsTotal: isFinal ? this.totalGemsPossible : this.gems.length,
      chartedPercent: Math.round(this.minimap.exploredFraction() * 100),
      score: this.score,
      stars,
      footer: isFinal
        ? "Every labyrinth charted. Press ENTER to descend again"
        : "Press ENTER or click for Descent " + (this.levelIndex + 2),
    };
    this.state = isFinal ? "victory" : "levelComplete";
    if (isFinal) this.sound.victoryFanfare();
    else this.sound.levelComplete();
    const exitCentre = this.tileCentre(this.exitTile.x, this.exitTile.y);
    this.particles.burst(exitCentre.x, exitCentre.y, { count: 70, color: "#ffd166", speed: 230, life: 1.2, size: 4 });
    this.particles.burst(this.player.x, this.player.y, { count: 40, color: "#2ee6c8", speed: 170, life: 1 });
  }

  gameOver(reason) {
    this.gameOverReason = reason;
    this.state = "gameOver";
    this.sound.gameOver();
  }

  // ---- Player tools --------------------------------------------------------

  useCompassPulse() {
    if (this.state !== "playing") return;
    if (this.compassPulses <= 0) {
      this.showBanner("No compass pulses left — trust your map!");
      this.sound.gateRattle();
      return;
    }
    this.compassPulses -= 1;
    this.compassArrowSeconds = 3;
    this.minimap.exitRevealed = true;
    this.particles.ring(this.player.x, this.player.y, { color: "#9fe8ff", speed: 330 });
    this.sound.compassPulse();
    this.showBanner("The compass trembles toward the portal…");
  }

  toggleChalkMark() {
    if (this.state !== "playing") return;
    const key = this.player.tileX + "," + this.player.tileY;
    if (this.chalkMarks.has(key)) {
      this.chalkMarks.delete(key);
      this.showBanner("Chalk mark rubbed away.");
    } else {
      this.chalkMarks.add(key);
      this.particles.chalkDust(this.player.x, this.player.y + 12);
      this.showBanner("Chalk ✕ — this turning is charted.");
    }
    this.sound.chalkScratch();
  }

  handleCanvasTap(screenX, screenY) {
    if (this.shotMode) return;
    if (this.state !== "playing") {
      this.confirm();
      return;
    }
    if (screenY < HUD_HEIGHT) return;
    const mapRect = this.minimapRect();
    if (
      screenX >= mapRect.x - 8 &&
      screenX <= mapRect.x + mapRect.width + 8 &&
      screenY >= mapRect.y - 8 &&
      screenY <= mapRect.y + mapRect.height + 34
    ) {
      return;
    }
    const worldX = screenX + this.cameraX;
    const worldY = screenY + this.cameraY;
    const tileX = Math.floor(worldX / TILE_SIZE);
    const tileY = Math.floor(worldY / TILE_SIZE);
    if (this.isSolid(tileX, tileY)) return;
    const path = bfsPath(
      this.tiles,
      this.player.tileX,
      this.player.tileY,
      tileX,
      tileY,
      this.blockedTiles(),
    );
    if (path && path.length > 1) {
      this.clickPath = path;
      this.clickPathIndex = 1;
      this.particles.ring(worldX, worldY, { count: 16, color: "#ffe9a8", speed: 90, life: 0.45 });
    }
  }

  // ---- Simulation ----------------------------------------------------------

  frame(nowMs) {
    if (this.lastFrameMs === null) this.lastFrameMs = nowMs;
    const dt = Math.min(0.05, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    this.timeSeconds += dt;
    if (this.bannerSeconds > 0) this.bannerSeconds -= dt;
    if (!this.shotMode) {
      if (this.state === "playing") this.updatePlaying(dt);
      else this.updateAmbient(dt);
    } else {
      this.particles.update(dt);
      this.emitAmbientParticles(dt);
    }
    this.drawFrame();
    requestAnimationFrame((ms) => this.frame(ms));
  }

  updateAmbient(dt) {
    this.particles.update(dt);
    this.emitAmbientParticles(dt);
    for (const wisp of this.wisps) {
      wisp.update(dt, this.tiles, this.blockedTiles(), -9999, -9999, this.timeSeconds);
    }
    if (this.gate && this.gate.open && this.gate.openFraction < 1) {
      this.gate.openFraction = Math.min(1, this.gate.openFraction + dt * 1.6);
    }
  }

  emitAmbientParticles(dt) {
    const lantern = this.player.lanternPosition(this.timeSeconds);
    if (Math.random() < dt * 14) this.particles.lanternEmber(lantern.x, lantern.y);
    const exitCentre = this.tileCentre(this.exitTile.x, this.exitTile.y);
    if (Math.random() < dt * 22) this.particles.portalMote(exitCentre.x, exitCentre.y, 30);
    for (const wisp of this.wisps) {
      if (Math.random() < dt * 20) this.particles.wispTrail(wisp.x, wisp.y, wisp.colors.trail);
    }
  }

  updatePlaying(dt) {
    this.elapsedSeconds += dt;
    if (this.compassArrowSeconds > 0) this.compassArrowSeconds -= dt;
    if (this.gateRattleCooldown > 0) this.gateRattleCooldown -= dt;

    // Movement: held keys win; otherwise follow a click-to-walk path.
    let direction = this.input.movementVector();
    const running = this.input.isRunning();
    if (direction) {
      this.clickPath = [];
    } else if (this.clickPathIndex < this.clickPath.length) {
      const node = this.clickPath[this.clickPathIndex];
      const target = this.tileCentre(node.x, node.y);
      const dx = target.x - this.player.x;
      const dy = target.y - this.player.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 7) {
        this.clickPathIndex += 1;
      } else {
        direction = { x: dx / distance, y: dy / distance };
      }
    }

    const previousX = this.player.x;
    const previousY = this.player.y;
    const enteredNewTile = this.player.update(dt, direction, running, (tx, ty) =>
      this.isSolid(tx, ty),
    );
    if (enteredNewTile) this.steps += 1;

    const moved = Math.hypot(this.player.x - previousX, this.player.y - previousY);
    this.footstepDistance += moved;
    if (moved > 0.4 && this.footstepDistance > (running ? 52 : 42)) {
      this.footstepDistance = 0;
      this.sound.footstep(running);
    }

    // Oil: the price of every wrong turning. Hurrying burns it faster.
    const burnRate = direction && running ? 1.5 : 1;
    this.oilSeconds = Math.max(0, this.oilSeconds - dt * burnRate);
    if (this.oilSeconds <= 0) {
      this.gutterSeconds += dt;
      if (this.gutterSeconds > 1 && this.gutterSeconds < 1.1) {
        this.showBanner("Your lantern is guttering — find oil, quickly!");
      }
      if (this.gutterSeconds >= 5) {
        this.gutterSeconds = 0;
        this.hearts -= 1;
        this.sound.hurt();
        this.showBanner("The dark bites… a heart fades.");
        if (this.hearts <= 0) {
          this.gameOver("The lantern died in " + this.level.name + ", and the dark kept the rest.");
          return;
        }
      }
    } else {
      this.gutterSeconds = 0;
    }

    this.revealAroundPlayer();
    this.updateCamera(dt);
    this.checkPickups();
    this.checkGate();
    this.updateWisps(dt);
    this.particles.update(dt);
    this.emitAmbientParticles(dt);

    const exitCentre = this.tileCentre(this.exitTile.x, this.exitTile.y);
    if (Math.hypot(this.player.x - exitCentre.x, this.player.y - exitCentre.y) < 30) {
      this.completeLevel();
    }
  }

  revealAroundPlayer() {
    const oilFraction = this.oilSeconds / this.level.startOilSeconds;
    const radius = 2.7 + Math.min(1, oilFraction) * 2.4;
    this.minimap.revealAround(this.player.tileX, this.player.tileY, radius);
  }

  checkPickups() {
    const near = (pickup) => {
      const centre = this.tileCentre(pickup.tileX, pickup.tileY);
      return Math.hypot(this.player.x - centre.x, this.player.y - centre.y) < 34;
    };

    for (const gem of this.gems) {
      if (gem.taken || !near(gem)) continue;
      gem.taken = true;
      this.gemsCollected += 1;
      this.gemCombo += 1;
      this.score += GEM_SCORE;
      const centre = this.tileCentre(gem.tileX, gem.tileY);
      this.particles.burst(centre.x, centre.y, { count: 22, color: "#2ee6c8", speed: 150 });
      this.sound.gemChime(this.gemCombo);
      this.showBanner("Gem gathered  " + this.gemsCollected + " / " + this.gems.length + "   +" + GEM_SCORE);
    }

    for (const flask of this.oilFlasks) {
      if (flask.taken || !near(flask)) continue;
      flask.taken = true;
      this.oilSeconds += OIL_PER_FLASK_SECONDS;
      const centre = this.tileCentre(flask.tileX, flask.tileY);
      this.particles.burst(centre.x, centre.y, { count: 26, color: "#ffb84d", speed: 140 });
      this.sound.oilPickup();
      this.showBanner("Lantern oil  +" + OIL_PER_FLASK_SECONDS + "s — the light steadies.");
    }

    if (this.heartPickup && !this.heartPickup.taken && near(this.heartPickup)) {
      this.heartPickup.taken = true;
      this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
      const centre = this.tileCentre(this.heartPickup.tileX, this.heartPickup.tileY);
      this.particles.burst(centre.x, centre.y, { count: 26, color: "#ff8fab", speed: 140 });
      this.sound.heartPickup();
      this.showBanner("A warm heart — courage restored.");
    }

    if (this.keyPickup && !this.keyPickup.taken && near(this.keyPickup)) {
      this.keyPickup.taken = true;
      this.hasKey = true;
      this.score += KEY_SCORE;
      const centre = this.tileCentre(this.keyPickup.tileX, this.keyPickup.tileY);
      this.particles.burst(centre.x, centre.y, { count: 34, color: "#ffd166", speed: 180 });
      this.sound.keyPickup();
      this.showBanner("Brass key found! Now back to the gate…");
    }
  }

  checkGate() {
    if (!this.gate) return;
    if (this.gate.open) {
      if (this.gate.openFraction < 1) {
        this.gate.openFraction = Math.min(1, this.gate.openFraction + 0.02);
      }
      return;
    }
    const centre = this.tileCentre(this.gate.x, this.gate.y);
    const distance = Math.hypot(this.player.x - centre.x, this.player.y - centre.y);
    if (distance > TILE_SIZE * 1.35) return;
    if (this.hasKey) {
      this.gate.open = true;
      this.hasKey = false;
      this.score += 100;
      this.particles.burst(centre.x, centre.y, { count: 36, color: "#ffd166", speed: 170 });
      this.sound.gateUnlock();
      this.showBanner("The brass gate grinds open…");
    } else if (this.gateRattleCooldown <= 0) {
      this.gateRattleCooldown = 2.4;
      this.sound.gateRattle();
      this.showBanner("Locked. Somewhere in the dark, a brass key waits.");
    }
  }

  updateWisps(dt) {
    for (const wisp of this.wisps) {
      const startedHunting = wisp.update(
        dt,
        this.tiles,
        this.blockedTiles(),
        this.player.x,
        this.player.y,
        this.timeSeconds,
      );
      if (startedHunting) this.sound.wispShriek();
      const distance = Math.hypot(wisp.x - this.player.x, wisp.y - this.player.y);
      if (distance < 31 && this.player.invulnerableSeconds <= 0) {
        this.hearts -= 1;
        this.elapsedSeconds += WISP_TIME_PENALTY_SECONDS;
        this.gemCombo = 0;
        this.player.invulnerableSeconds = 2.3;
        this.player.applyKnockback(wisp.x, wisp.y);
        this.particles.burst(this.player.x, this.player.y, { count: 30, color: "#bfe9ff", speed: 190 });
        this.sound.hurt();
        this.sound.wispShriek();
        if (this.hearts <= 0) {
          this.gameOver("The wisps of " + this.level.name + " snuffed the last of your courage.");
          return;
        }
        this.showBanner("Wisp sting! −1 heart, +" + WISP_TIME_PENALTY_SECONDS + "s on the clock.");
      }
    }
  }

  tileCentre(tileX, tileY) {
    return { x: (tileX + 0.5) * TILE_SIZE, y: (tileY + 0.5) * TILE_SIZE };
  }

  snapCameraToPlayer() {
    this.cameraX = this.clampCameraX(this.player.x - VIEW_WIDTH / 2);
    this.cameraY = this.clampCameraY(this.player.y - VIEW_HEIGHT / 2 - 24);
  }

  updateCamera(dt) {
    const targetX = this.clampCameraX(this.player.x - VIEW_WIDTH / 2);
    const targetY = this.clampCameraY(this.player.y - VIEW_HEIGHT / 2 - 24);
    const ease = Math.min(1, dt * 5.2);
    this.cameraX += (targetX - this.cameraX) * ease;
    this.cameraY += (targetY - this.cameraY) * ease;
  }

  clampCameraX(value) {
    if (this.worldWidth <= VIEW_WIDTH) return (this.worldWidth - VIEW_WIDTH) / 2;
    return Math.max(0, Math.min(this.worldWidth - VIEW_WIDTH, value));
  }

  clampCameraY(value) {
    if (this.worldHeight <= VIEW_HEIGHT) return (this.worldHeight - VIEW_HEIGHT) / 2;
    return Math.max(0, Math.min(this.worldHeight - VIEW_HEIGHT, value));
  }

  minimapRect() {
    const width = 296;
    const height = Math.round((width * this.tileHeight) / this.tileWidth);
    const clampedHeight = Math.max(150, Math.min(300, height));
    return {
      x: VIEW_WIDTH - width - 18,
      y: HUD_HEIGHT + 14,
      width,
      height: clampedHeight,
    };
  }

  // ---- Drawing -------------------------------------------------------------

  drawFrame() {
    const ctx = this.ctx;
    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);

    ctx.fillStyle = "#04161d";
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.drawImage(this.staticCave, -camX, -camY);

    // Chalk marks on the cave floor.
    for (const key of this.chalkMarks) {
      const [tx, ty] = key.split(",").map(Number);
      const centre = this.tileCentre(tx, ty);
      drawChalkMark(ctx, centre.x - camX, centre.y - camY);
    }

    // Click-to-walk route dots.
    if (this.clickPath.length > 0 && this.state === "playing") {
      ctx.fillStyle = "rgba(255, 233, 168, 0.85)";
      for (let i = this.clickPathIndex; i < this.clickPath.length; i += 2) {
        const centre = this.tileCentre(this.clickPath[i].x, this.clickPath[i].y);
        ctx.beginPath();
        ctx.arc(centre.x - camX, centre.y - camY, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const gem of this.gems) {
      if (gem.taken) continue;
      const centre = this.tileCentre(gem.tileX, gem.tileY);
      drawGem(ctx, centre.x - camX, centre.y - camY, this.timeSeconds, gem.phase);
    }
    for (const flask of this.oilFlasks) {
      if (flask.taken) continue;
      const centre = this.tileCentre(flask.tileX, flask.tileY);
      drawOilFlask(ctx, centre.x - camX, centre.y - camY, this.timeSeconds);
    }
    if (this.heartPickup && !this.heartPickup.taken) {
      const centre = this.tileCentre(this.heartPickup.tileX, this.heartPickup.tileY);
      drawHeartPickup(ctx, centre.x - camX, centre.y - camY, this.timeSeconds);
    }
    if (this.keyPickup && !this.keyPickup.taken) {
      const centre = this.tileCentre(this.keyPickup.tileX, this.keyPickup.tileY);
      drawBrassKey(ctx, centre.x - camX, centre.y - camY, this.timeSeconds);
    }
    if (this.gate) {
      const centre = this.tileCentre(this.gate.x, this.gate.y);
      drawLockedGate(ctx, centre.x - camX, centre.y - camY, this.gate.openFraction, this.timeSeconds);
    }

    const exitCentre = this.tileCentre(this.exitTile.x, this.exitTile.y);
    drawExitPortal(ctx, exitCentre.x - camX, exitCentre.y - camY, this.timeSeconds);

    for (const wisp of this.wisps) wisp.draw(ctx, camX, camY, this.timeSeconds);
    this.player.draw(ctx, camX, camY, this.timeSeconds);

    // Darkness with holes for every light source.
    const lantern = this.player.lanternPosition(this.timeSeconds);
    const oilFraction = Math.min(1, this.oilSeconds / this.level.startOilSeconds);
    const lanternRadius = LanternLighting.radiusForOil(oilFraction, this.timeSeconds);
    const glows = [
      { x: lantern.x - camX, y: lantern.y - camY, radius: lanternRadius, strength: 1 },
      { x: exitCentre.x - camX, y: exitCentre.y - camY, radius: 190, strength: 0.92 },
    ];
    for (const wisp of this.wisps) {
      glows.push({ x: wisp.x - camX, y: wisp.y - camY, radius: 118, strength: 0.72 });
    }
    if (this.keyPickup && !this.keyPickup.taken) {
      const centre = this.tileCentre(this.keyPickup.tileX, this.keyPickup.tileY);
      glows.push({ x: centre.x - camX, y: centre.y - camY, radius: 104, strength: 0.66 });
    }
    this.lighting.drawDarkness(ctx, glows, this.state === "title" ? 0.74 : 0.82);
    this.lighting.drawWarmWash(ctx, lantern.x - camX, lantern.y - camY, lanternRadius);
    this.lighting.drawExitBeam(ctx, exitCentre.x - camX, exitCentre.y - camY, this.timeSeconds);
    this.particles.draw(ctx, camX, camY);

    if (this.compassArrowSeconds > 0 && this.state === "playing") {
      this.drawCompassArrow(ctx, exitCentre);
    }

    this.lighting.drawVignette(ctx);

    if (this.state !== "title") {
      drawHud(ctx, VIEW_WIDTH, {
        levelIndex: this.levelIndex,
        levelName: this.level.name,
        totalLevels: LEVELS.length,
        elapsedSeconds: this.elapsedSeconds,
        steps: this.steps,
        gemsCollected: this.gemsCollected,
        gemsTotal: this.gems.length,
        score: this.score,
        hearts: this.hearts,
        maxHearts: MAX_HEARTS,
        oilFraction,
        oilSeconds: this.oilSeconds,
        compassPulses: this.compassPulses,
        hasKey: this.hasKey,
        needsKey: Boolean(this.gate && !this.gate.open),
        muted: this.sound.muted,
      }, this.timeSeconds);

      const rect = this.minimapRect();
      this.minimap.draw(ctx, rect.x, rect.y, rect.width, rect.height, {
        player: { x: this.player.tileX, y: this.player.tileY },
        exit: this.exitTile,
        key: this.keyPickup,
        gems: this.gems,
        chalk: this.chalkMarks,
        gate: this.gate,
      }, this.timeSeconds);
    }

    if (this.state === "playing") {
      drawBanner(ctx, VIEW_WIDTH, this.bannerText, Math.min(1, this.bannerSeconds));
    } else if (this.state === "title") {
      drawTitleScreen(ctx, VIEW_WIDTH, VIEW_HEIGHT, this.timeSeconds);
    } else if (this.state === "paused") {
      drawPauseScreen(ctx, VIEW_WIDTH, VIEW_HEIGHT);
    } else if (this.state === "levelComplete" || this.state === "victory") {
      drawLevelComplete(ctx, VIEW_WIDTH, VIEW_HEIGHT, this.levelStats);
    } else if (this.state === "gameOver") {
      drawGameOver(ctx, VIEW_WIDTH, VIEW_HEIGHT, {
        reason: this.gameOverReason,
        levelName: "Descent " + (this.levelIndex + 1) + " — " + this.level.name,
        timeSeconds: this.elapsedSeconds,
        gemsCollected: this.gemsCollected,
        gemsTotal: this.gems.length,
        score: this.score,
      });
    }
  }

  drawCompassArrow(ctx, exitCentre) {
    const angle = Math.atan2(exitCentre.y - this.player.y, exitCentre.x - this.player.x);
    const fade = Math.min(1, this.compassArrowSeconds);
    const orbit = 74 + Math.sin(this.timeSeconds * 5) * 5;
    const x = this.player.x - this.cameraX + Math.cos(angle) * orbit;
    const y = this.player.y - this.cameraY + Math.sin(angle) * orbit;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "#9fe8ff";
    ctx.strokeStyle = "#0d4a5e";
    ctx.lineWidth = 2;
    ctx.shadowColor = "rgba(120, 220, 255, 0.9)";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---- Deterministic showcase scenes for screenshots -----------------------
  // ?shot=cover|title|deep|victory stages real gameplay states (fixed seeds,
  // a walked route inked onto the map, a filled-in HUD) so screenshots show
  // the game exactly as it renders in play.

  setupShotScene(shot) {
    if (shot === "title") {
      this.state = "title";
      this.placePlayerOnSolutionPath(0.16);
      this.revealAlongSolutionPath(0.3);
      this.snapCameraToPlayer();
      return;
    }
    if (shot === "cover") {
      this.score = 640;
      this.loadLevel(1);
      this.state = "playing";
      this.placePlayerTilesBeforeExit(13);
      this.revealAlongSolutionPath(1);
      this.minimap.exitRevealed = true;
      this.elapsedSeconds = 84;
      this.steps = 132;
      this.markGemsTaken(4);
      this.oilSeconds = this.level.startOilSeconds * 0.64;
      this.compassPulses = 2;
      this.chalkMarks.add(this.solutionPath[Math.floor(this.solutionPath.length * 0.4)].x + "," +
        this.solutionPath[Math.floor(this.solutionPath.length * 0.4)].y);
      this.compassArrowSeconds = 2.4;
      this.stageWispsNearPlayer();
      this.snapCameraToPlayer();
      this.revealAroundPlayer();
      return;
    }
    if (shot === "deep") {
      this.score = 2180;
      this.loadLevel(3);
      this.state = "playing";
      this.placePlayerBeforeGate(7);
      this.revealAlongSolutionPath(0.72);
      this.minimap.exitRevealed = true;
      this.elapsedSeconds = 167;
      this.steps = 286;
      this.hearts = 2;
      this.markGemsTaken(5);
      this.oilSeconds = this.level.startOilSeconds * 0.4;
      this.compassPulses = 1;
      this.hasKey = false;
      if (this.keyPickup) this.keyPickup.taken = false;
      this.stageWispsNearPlayer();
      this.snapCameraToPlayer();
      this.revealAroundPlayer();
      return;
    }
    if (shot === "victory") {
      this.score = 3420;
      this.loadLevel(2);
      this.state = "playing";
      this.placePlayerTilesBeforeExit(2);
      this.revealAlongSolutionPath(1);
      this.minimap.exitRevealed = true;
      this.elapsedSeconds = 118;
      this.steps = 214;
      this.markGemsTaken(7);
      this.oilSeconds = this.level.startOilSeconds * 0.52;
      this.compassPulses = 2;
      this.snapCameraToPlayer();
      this.levelStats = {
        title: "Descent complete!",
        subtitle: this.level.name + " charted · time bonus +60",
        timeSeconds: 118,
        parSeconds: this.level.parSeconds,
        steps: 214,
        gemsCollected: 7,
        gemsTotal: this.gems.length,
        chartedPercent: Math.round(this.minimap.exploredFraction() * 100),
        score: 3420,
        stars: 3,
        footer: "Press ENTER or click for Descent 4",
      };
      this.state = "levelComplete";
    }
  }

  placePlayerOnSolutionPath(fraction) {
    const index = Math.min(
      this.solutionPath.length - 1,
      Math.floor(this.solutionPath.length * fraction),
    );
    const tile = this.solutionPath[index];
    this.player.x = (tile.x + 0.5) * TILE_SIZE;
    this.player.y = (tile.y + 0.5) * TILE_SIZE;
    this.player.lastTileX = tile.x;
    this.player.lastTileY = tile.y;
  }

  placePlayerTilesBeforeExit(tilesBefore) {
    const index = Math.max(0, this.solutionPath.length - 1 - tilesBefore);
    const tile = this.solutionPath[index];
    this.player.x = (tile.x + 0.5) * TILE_SIZE;
    this.player.y = (tile.y + 0.5) * TILE_SIZE;
    this.player.lastTileX = tile.x;
    this.player.lastTileY = tile.y;
    this.player.facing = 1;
  }

  placePlayerBeforeGate(tilesBefore) {
    if (!this.gate) {
      this.placePlayerOnSolutionPath(0.6);
      return;
    }
    const gateIndex = this.solutionPath.findIndex(
      (p) => p.x === this.gate.x && p.y === this.gate.y,
    );
    const index = Math.max(0, gateIndex - tilesBefore);
    const tile = this.solutionPath[index];
    this.player.x = (tile.x + 0.5) * TILE_SIZE;
    this.player.y = (tile.y + 0.5) * TILE_SIZE;
    this.player.lastTileX = tile.x;
    this.player.lastTileY = tile.y;
    this.player.facing = 1;
  }

  revealAlongSolutionPath(fraction) {
    const count = Math.floor(this.solutionPath.length * fraction);
    for (let i = 0; i < count; i += 2) {
      const tile = this.solutionPath[i];
      this.minimap.revealAround(tile.x, tile.y, 2.6);
    }
  }

  markGemsTaken(count) {
    let marked = 0;
    for (const gem of this.gems) {
      if (marked >= count) break;
      gem.taken = true;
      marked += 1;
    }
    this.gemsCollected = marked;
  }

  stageWispsNearPlayer() {
    // Park two wisps in nearby corridors so the deep shot shows the threat.
    const distances = bfsDistances(
      this.tiles,
      this.player.tileX,
      this.player.tileY,
      this.blockedTiles(),
    );
    const spots = [];
    for (let y = 1; y < this.tileHeight - 1; y += 1) {
      for (let x = 1; x < this.tileWidth - 1; x += 1) {
        const d = distances[y][x];
        if (d >= 5 && d <= 8 && this.tiles[y][x] === 0) spots.push({ x, y, d });
      }
    }
    spots.sort((a, b) => a.d - b.d);
    const chosen = [];
    for (const spot of spots) {
      if (chosen.length >= 2) break;
      if (chosen.some((c) => Math.abs(c.x - spot.x) + Math.abs(c.y - spot.y) < 7)) continue;
      chosen.push(spot);
    }
    chosen.forEach((spot, i) => {
      if (this.wisps[i]) {
        this.wisps[i].x = (spot.x + 0.5) * TILE_SIZE;
        this.wisps[i].y = (spot.y + 0.5) * TILE_SIZE;
        this.wisps[i].hunting = i === 0;
      }
    });
  }
}

const canvas = document.getElementById("game");
new LanterndeepGame(canvas);
