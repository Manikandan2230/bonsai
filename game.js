(() => {
  "use strict";

  /**
   * G0950: Bonsai Gyroscope
   * 2D Fantasy Miniature Bonsai Garden with layered backgrounds, floating terraces,
   * stone platforms, water, Japanese bonsai trees, grass, flowers, and gyroscope physics.
   */
  class BonsaiGyroscopeGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.container = document.getElementById("canvas-container");

      // HUD & Overlay elements
      this.hudStability = document.getElementById("hud-stability");
      this.hudScore = document.getElementById("hud-score");
      this.overlay = document.getElementById("game-overlay");
      this.overlayTitle = document.getElementById("overlay-title");
      this.overlaySubtitle = document.getElementById("overlay-subtitle");
      this.btnStart = document.getElementById("btn-start");
      this.btnPause = document.getElementById("btn-pause");

      // Viewport & DPI state
      this.width = 0;
      this.height = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Game loop state
      this.state = "menu"; // "menu" | "playing" | "paused" | "gameover"
      this.lastTime = 0;
      this.elapsed = 0;
      this.rafId = null;

      // Gameplay state
      this.score = 0;
      this.stability = 100;
      this.tiltAngle = 0;
      this.tiltVelocity = 0;
      this.gyroSpin = 0;
      this.inputTilt = 0;
      this.keys = { left: false, right: false };

      // Ambient scene entities
      this.stars = this.createStars(75);
      this.fireflies = this.createFireflies(28);
      this.waterfallDrops = this.createWaterfallDrops(24);

      this.init();
    }

    createStars(count) {
      const stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random(),
          y: Math.random() * 0.65,
          r: 0.6 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.8 + Math.random() * 1.8
        });
      }
      return stars;
    }

    createFireflies(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random(),
          y: 0.15 + Math.random() * 0.75,
          vx: (Math.random() - 0.5) * 0.018,
          vy: (Math.random() - 0.5) * 0.012,
          r: 1.5 + Math.random() * 2.5,
          phase: Math.random() * Math.PI * 2,
          hue: Math.random() > 0.35 ? "217, 178, 111" : "127, 214, 155"
        });
      }
      return list;
    }

    createWaterfallDrops(count) {
      const drops = [];
      for (let i = 0; i < count; i++) {
        drops.push({
          t: Math.random(),
          speed: 0.45 + Math.random() * 0.35,
          xOffset: (Math.random() - 0.5) * 14,
          size: 1.5 + Math.random() * 2.5
        });
      }
      return drops;
    }

    init() {
      this.resize();
      this.bindEvents();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resize());
      this.btnStart.addEventListener("click", () => this.startGame());
      this.btnPause.addEventListener("click", () => this.togglePause());

      window.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.keys.left = true;
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.keys.right = true;
        if ((e.key === " " || e.key === "Escape") && (this.state === "playing" || this.state === "paused")) {
          this.togglePause();
        }
      });

      window.addEventListener("keyup", (e) => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.keys.left = false;
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.keys.right = false;
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (this.state !== "playing") return;
        const rect = this.canvas.getBoundingClientRect();
        const normalizedX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.inputTilt = Math.max(-1, Math.min(1, normalizedX));
      });
    }

    resize() {
      const rect = this.container.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(1, rect.width);
      this.height = Math.max(1, rect.height);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    startGame() {
      this.score = 0;
      this.stability = 100;
      this.tiltAngle = 0.04;
      this.tiltVelocity = 0;
      this.inputTilt = 0;
      this.state = "playing";
      this.btnPause.textContent = "Pause";
      this.overlay.classList.add("hidden");
      this.updateHUD();
    }

    togglePause() {
      if (this.state === "playing") {
        this.state = "paused";
        this.btnPause.textContent = "Resume";
        this.overlayTitle.textContent = "Paused";
        this.overlaySubtitle.textContent = "Take a breath. Press Resume or Space to continue.";
        this.btnStart.textContent = "Restart";
        this.overlay.classList.remove("hidden");
      } else if (this.state === "paused") {
        this.state = "playing";
        this.btnPause.textContent = "Pause";
        this.overlay.classList.add("hidden");
      }
    }

    loop(timestamp) {
      const rawDt = (timestamp - this.lastTime) / 1000;
      this.lastTime = timestamp;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    update(dt) {
      this.elapsed += dt;
      this.gyroSpin += dt * (this.state === "playing" ? 4.2 : 1.4);

      // Update fireflies
      for (const f of this.fireflies) {
        f.x += f.vx * dt;
        f.y += f.vy * dt + Math.sin(this.elapsed * 1.5 + f.phase) * 0.004 * dt;
        if (f.x < 0) f.x = 1;
        if (f.x > 1) f.x = 0;
        if (f.y < 0.1) f.y = 0.9;
        if (f.y > 0.9) f.y = 0.1;
      }

      // Update waterfall droplets
      for (const d of this.waterfallDrops) {
        d.t = (d.t + d.speed * dt) % 1;
      }

      if (this.state !== "playing") return;

      let control = this.inputTilt;
      if (this.keys.left) control -= 1;
      if (this.keys.right) control += 1;
      control = Math.max(-1, Math.min(1, control));

      const gravityTorque = Math.sin(this.tiltAngle) * 3.2;
      const playerTorque = control * 2.6;
      const damping = -this.tiltVelocity * 1.4;

      this.tiltVelocity += (gravityTorque + playerTorque + damping) * dt;
      this.tiltAngle += this.tiltVelocity * dt;

      const tiltRatio = Math.min(1, Math.abs(this.tiltAngle) / 0.85);
      this.stability = Math.max(0, Math.round((1 - tiltRatio) * 100));
      this.score += dt * 10;

      if (Math.abs(this.tiltAngle) >= 0.85) {
        this.state = "gameover";
        this.overlayTitle.textContent = "Balance Lost";
        this.overlaySubtitle.textContent = `Final Score: ${Math.floor(this.score)}`;
        this.btnStart.textContent = "Play Again";
        this.overlay.classList.remove("hidden");
      }

      this.updateHUD();
    }

    updateHUD() {
      this.hudStability.textContent = `${this.stability}%`;
      this.hudScore.textContent = `${Math.floor(this.score)}`;
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      ctx.clearRect(0, 0, w, h);

      // 1. Layered Fantasy Sky, Moon & Stars
      this.drawSkyAndStars(ctx, w, h);

      // 2. Parallax-style Distant Mountain Silhouettes
      this.drawMountains(ctx, w, h);

      // 3. Drifting Mist Bands
      this.drawMist(ctx, w, h);

      // 4. Satellite Floating Terraces
      this.drawSatelliteTerraces(ctx, w, h);

      // 5. Central Hero Bonsai Terrace & Gyroscope
      const cx = w * 0.5;
      const cy = h * 0.62;
      const scale = Math.min(w, h) / 620;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Gyroscope base rings
      this.drawGyroscope(ctx);

      // Tilting miniature bonsai garden terrace
      ctx.save();
      ctx.rotate(this.tiltAngle);
      this.drawMainTerrace(ctx);
      this.drawWaterAndWaterfall(ctx);
      this.drawGrassAndFlowers(ctx);
      this.drawBonsaiTree(ctx, 18, -28, 1.0);
      ctx.restore();

      ctx.restore();

      // 6. Foreground Glowing Fireflies
      this.drawFireflies(ctx, w, h);
    }

    drawSkyAndStars(ctx, w, h) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0b111e");
      sky.addColorStop(0.45, "#142430");
      sky.addColorStop(0.8, "#1e3738");
      sky.addColorStop(1, "#2a413b");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Stars
      for (const s of this.stars) {
        const alpha = 0.35 + 0.55 * Math.sin(this.elapsed * s.speed + s.phase);
        ctx.fillStyle = `rgba(238, 243, 238, ${Math.max(0.1, alpha)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing Moon
      const moonX = w * 0.78;
      const moonY = h * 0.2;
      const moonR = Math.min(w, h) * 0.065;
      const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.2);
      halo.addColorStop(0, "rgba(255, 240, 200, 0.32)");
      halo.addColorStop(0.5, "rgba(180, 220, 200, 0.08)");
      halo.addColorStop(1, "rgba(180, 220, 200, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR * 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f9efd6";
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMountains(ctx, w, h) {
      // Far ridge
      ctx.fillStyle = "rgba(19, 32, 40, 0.85)";
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.62);
      ctx.lineTo(w * 0.18, h * 0.46);
      ctx.lineTo(w * 0.36, h * 0.58);
      ctx.lineTo(w * 0.55, h * 0.42);
      ctx.lineTo(w * 0.75, h * 0.56);
      ctx.lineTo(w * 0.92, h * 0.47);
      ctx.lineTo(w, h * 0.55);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Closer misty ridge
      ctx.fillStyle = "rgba(23, 41, 42, 0.9)";
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.72);
      ctx.lineTo(w * 0.22, h * 0.6);
      ctx.lineTo(w * 0.45, h * 0.69);
      ctx.lineTo(w * 0.68, h * 0.57);
      ctx.lineTo(w * 0.88, h * 0.68);
      ctx.lineTo(w, h * 0.64);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    drawMist(ctx, w, h) {
      const drift = Math.sin(this.elapsed * 0.25) * 30;
      const mistGrad = ctx.createLinearGradient(0, h * 0.55, 0, h);
      mistGrad.addColorStop(0, "rgba(165, 210, 195, 0)");
      mistGrad.addColorStop(0.5, "rgba(165, 210, 195, 0.08)");
      mistGrad.addColorStop(1, "rgba(15, 25, 24, 0.45)");
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);

      ctx.fillStyle = "rgba(200, 230, 218, 0.05)";
      ctx.beginPath();
      ctx.ellipse(w * 0.3 + drift, h * 0.72, w * 0.28, 28, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.72 - drift, h * 0.78, w * 0.3, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawSatelliteTerraces(ctx, w, h) {
      const terraces = [
        { x: w * 0.16, y: h * 0.44, scale: 0.42, phase: 0 },
        { x: w * 0.84, y: h * 0.48, scale: 0.36, phase: 2.1 },
        { x: w * 0.24, y: h * 0.73, scale: 0.28, phase: 4.2 }
      ];

      for (const t of terraces) {
        const bob = Math.sin(this.elapsed * 1.1 + t.phase) * 7;
        ctx.save();
        ctx.translate(t.x, t.y + bob);
        ctx.scale(t.scale, t.scale);

        // Floating rock underside
        ctx.fillStyle = "#293533";
        ctx.beginPath();
        ctx.moveTo(-90, 0);
        ctx.lineTo(90, 0);
        ctx.lineTo(48, 65);
        ctx.lineTo(-10, 92);
        ctx.lineTo(-65, 50);
        ctx.closePath();
        ctx.fill();

        // Stone platform top
        ctx.fillStyle = "#4d615b";
        ctx.beginPath();
        ctx.ellipse(0, 0, 92, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Grass cap
        ctx.fillStyle = "#5c946e";
        ctx.beginPath();
        ctx.ellipse(0, -4, 84, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mini bonsai on satellite terrace
        this.drawBonsaiTree(ctx, -8, -8, 0.55);

        ctx.restore();
      }
    }

    drawGyroscope(ctx) {
      // Outer golden gimbal ring
      ctx.strokeStyle = "#d9b26f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 12, 175, 42, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner spinning ring
      ctx.strokeStyle = "rgba(217, 178, 111, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 12, 145, 32, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting energy node
      const orbX = Math.cos(this.gyroSpin) * 168;
      const orbY = 12 + Math.sin(this.gyroSpin) * 40;
      ctx.fillStyle = "#f9efd6";
      ctx.beginPath();
      ctx.arc(orbX, orbY, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMainTerrace(ctx) {
      // Craggy floating stone underside
      const rockGrad = ctx.createLinearGradient(0, -20, 0, 130);
      rockGrad.addColorStop(0, "#3d4d49");
      rockGrad.addColorStop(1, "#1c2624");
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.moveTo(-165, -20);
      ctx.lineTo(165, -20);
      ctx.lineTo(130, 48);
      ctx.lineTo(65, 95);
      ctx.lineTo(-8, 132);
      ctx.lineTo(-85, 86);
      ctx.lineTo(-140, 36);
      ctx.closePath();
      ctx.fill();

      // Chiseled stone platform rim
      ctx.fillStyle = "#5c7069";
      ctx.beginPath();
      ctx.ellipse(0, -20, 168, 30, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lush moss & grass turf
      const grassGrad = ctx.createLinearGradient(-150, -35, 150, -10);
      grassGrad.addColorStop(0, "#4e825f");
      grassGrad.addColorStop(0.5, "#6aa876");
      grassGrad.addColorStop(1, "#4c7d5c");
      ctx.fillStyle = grassGrad;
      ctx.beginPath();
      ctx.ellipse(0, -25, 156, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Decorative stepping stones
      ctx.fillStyle = "#7a8d86";
      ctx.beginPath();
      ctx.ellipse(-28, -16, 16, 6, 0.1, 0, Math.PI * 2);
      ctx.ellipse(8, -14, 12, 5, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    drawWaterAndWaterfall(ctx) {
      // Serene pond on left side of terrace
      const pondGrad = ctx.createLinearGradient(-120, -32, -45, -16);
      pondGrad.addColorStop(0, "#3b8ea5");
      pondGrad.addColorStop(1, "#6ed3cf");
      ctx.fillStyle = pondGrad;
      ctx.beginPath();
      ctx.ellipse(-86, -24, 48, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shimmering water ripples
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.2;
      const ripple = Math.sin(this.elapsed * 2.5) * 4;
      ctx.beginPath();
      ctx.moveTo(-106 + ripple, -24);
      ctx.lineTo(-76 + ripple, -24);
      ctx.stroke();

      // Cascading waterfall over the left edge
      const wfGrad = ctx.createLinearGradient(-132, -20, -132, 95);
      wfGrad.addColorStop(0, "rgba(110, 211, 207, 0.85)");
      wfGrad.addColorStop(0.7, "rgba(110, 211, 207, 0.45)");
      wfGrad.addColorStop(1, "rgba(200, 245, 240, 0)");
      ctx.fillStyle = wfGrad;
      ctx.beginPath();
      ctx.moveTo(-140, -20);
      ctx.lineTo(-122, -20);
      ctx.lineTo(-126, 95);
      ctx.lineTo(-146, 95);
      ctx.closePath();
      ctx.fill();

      // Animated waterfall droplets
      ctx.fillStyle = "rgba(235, 252, 255, 0.75)";
      for (const d of this.waterfallDrops) {
        const dy = -16 + d.t * 105;
        const dx = -132 + d.xOffset;
        ctx.globalAlpha = 1 - d.t;
        ctx.beginPath();
        ctx.arc(dx, dy, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawGrassAndFlowers(ctx) {
      const sway = Math.sin(this.elapsed * 2.2) * 3;

      // Grass tufts
      ctx.strokeStyle = "#7fb685";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      const tufts = [-142, -52, -18, 62, 108, 138];
      for (const gx of tufts) {
        const gy = -24;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx - 3 + sway * 0.5, gy - 10, gx - 6 + sway, gy - 16);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 3 + sway * 0.5, gy - 12, gx + 5 + sway, gy - 18);
        ctx.stroke();
      }

      // Fantasy glowing flowers
      const flowers = [
        { x: -38, y: -26, color: "#f4a2b8" },
        { x: 78, y: -22, color: "#ffd180" },
        { x: 118, y: -27, color: "#f4a2b8" },
        { x: -124, y: -29, color: "#b39ddb" }
      ];

      for (const fl of flowers) {
        ctx.fillStyle = fl.color;
        for (let p = 0; p < 5; p++) {
          const ang = (p / 5) * Math.PI * 2 + this.elapsed * 0.4;
          ctx.beginPath();
          ctx.arc(fl.x + Math.cos(ang) * 4, fl.y + Math.sin(ang) * 4, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#fff8dc";
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawBonsaiTree(ctx, baseX, baseY, scale) {
      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.scale(scale, scale);

      // Gnarled Japanese bonsai trunk
      ctx.strokeStyle = "#5c4332";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-22, -32, 24, -64, -8, -104);
      ctx.stroke();

      // Secondary branches
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-6, -48);
      ctx.quadraticCurveTo(-42, -58, -56, -72);
      ctx.moveTo(4, -76);
      ctx.quadraticCurveTo(42, -82, 54, -96);
      ctx.stroke();

      // Cloud-pruned foliage pads
      const pads = [
        { x: -58, y: -76, rx: 34, ry: 16, c1: "#4e8a62", c2: "#7ec48c" },
        { x: 54, y: -100, rx: 32, ry: 15, c1: "#4e8a62", c2: "#7ec48c" },
        { x: -10, y: -116, rx: 46, ry: 21, c1: "#58996c", c2: "#8fd49c" }
      ];

      for (const pad of pads) {
        ctx.fillStyle = pad.c1;
        ctx.beginPath();
        ctx.ellipse(pad.x, pad.y + 4, pad.rx, pad.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pad.c2;
        ctx.beginPath();
        ctx.ellipse(pad.x - 4, pad.y - 2, pad.rx * 0.85, pad.ry * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawFireflies(ctx, w, h) {
      for (const f of this.fireflies) {
        const pulse = 0.4 + 0.6 * Math.sin(this.elapsed * 2.8 + f.phase);
        const fx = f.x * w;
        const fy = f.y * h;
        const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, f.r * 4);
        glow.addColorStop(0, `rgba(${f.hue}, ${0.9 * pulse})`);
        glow.addColorStop(1, `rgba(${f.hue}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new BonsaiGyroscopeGame();
  });
})();
