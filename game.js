(() => {
  "use strict";

  /**
   * G0950: Bonsai Gyroscope
   * Core game initialization, responsive canvas sizing, input handling, and animation loop.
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
      this.rafId = null;

      // Gameplay state
      this.score = 0;
      this.stability = 100;
      this.tiltAngle = 0;      // radians
      this.tiltVelocity = 0;   // rad/s
      this.gyroSpin = 0;       // radians
      this.inputTilt = 0;      // -1..1 from keyboard/pointer
      this.keys = { left: false, right: false };

      this.init();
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
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          this.keys.left = true;
        }
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          this.keys.right = true;
        }
        if (e.key === " " || e.key === "Escape") {
          if (this.state === "playing" || this.state === "paused") {
            this.togglePause();
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          this.keys.left = false;
        }
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          this.keys.right = false;
        }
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
      const dt = Math.min(rawDt, 0.05); // Cap delta time to prevent jumps on tab switch

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    update(dt) {
      // Ambient gyroscope spin in all states
      this.gyroSpin += dt * (this.state === "playing" ? 4.5 : 1.5);

      if (this.state !== "playing") return;

      // Combine keyboard and pointer input
      let control = this.inputTilt;
      if (this.keys.left) control -= 1;
      if (this.keys.right) control += 1;
      control = Math.max(-1, Math.min(1, control));

      // Simple inverted-pendulum-style balance physics
      const gravityTorque = Math.sin(this.tiltAngle) * 3.2;
      const playerTorque = control * 2.6;
      const damping = -this.tiltVelocity * 1.4;

      this.tiltVelocity += (gravityTorque + playerTorque + damping) * dt;
      this.tiltAngle += this.tiltVelocity * dt;

      // Update stability and score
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
      const cx = this.width / 2;
      const cy = this.height * 0.58;
      const scale = Math.min(this.width, this.height) / 600;

      ctx.clearRect(0, 0, this.width, this.height);

      // Subtle radial backdrop
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(this.width, this.height) * 0.6);
      grad.addColorStop(0, "rgba(127, 182, 133, 0.08)");
      grad.addColorStop(1, "rgba(15, 20, 18, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.rotate(this.tiltAngle);

      // Gyroscope outer ring
      ctx.strokeStyle = "#d9b26f";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 110, 32, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Spinning inner flywheel markers
      const markerX = Math.cos(this.gyroSpin) * 95;
      ctx.fillStyle = "#eef3ee";
      ctx.beginPath();
      ctx.arc(markerX, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      // Bonsai pot
      ctx.fillStyle = "#2b3a33";
      ctx.strokeStyle = "#7fb685";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-48, -10);
      ctx.lineTo(48, -10);
      ctx.lineTo(36, 18);
      ctx.lineTo(-36, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bonsai trunk
      ctx.strokeStyle = "#8c6d53";
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(-18, -60, 10, -105);
      ctx.stroke();

      // Bonsai foliage canopy
      ctx.fillStyle = "#7fb685";
      ctx.beginPath();
      ctx.arc(10, -120, 42, 0, Math.PI * 2);
      ctx.arc(-26, -100, 28, 0, Math.PI * 2);
      ctx.arc(40, -98, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new BonsaiGyroscopeGame();
  });
})();
