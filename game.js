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
      this.hudLevel = document.getElementById("hud-level");
      this.hudStability = document.getElementById("hud-stability");
      this.hudGyro = document.getElementById("hud-gyro");
      this.hudEmp = document.getElementById("hud-emp");
      this.hudSwitches = document.getElementById("hud-switches");
      this.hudObjective = document.getElementById("hud-objective");
      this.hudScore = document.getElementById("hud-score");
      this.overlay = document.getElementById("game-overlay");
      this.overlayTitle = document.getElementById("overlay-title");
      this.overlaySubtitle = document.getElementById("overlay-subtitle");
      this.btnStart = document.getElementById("btn-start");
      this.btnResume = document.getElementById("btn-resume");
      this.btnNext = document.getElementById("btn-next");
      this.btnMenu = document.getElementById("btn-menu");
      this.menuTabsEl = document.getElementById("menu-tabs");
      this.menuInfoEl = document.getElementById("menu-info");
      this.btnLevel1 = document.getElementById("btn-level-1");
      this.btnLevel2 = document.getElementById("btn-level-2");
      this.levelSelectEl = document.getElementById("level-select");
      this.btnPause = document.getElementById("btn-pause");
      this.btnMute = document.getElementById("btn-mute");
      this.volumeSlider = document.getElementById("volume-slider");

      // Web Audio API system
      this.audioCtx = null;
      this.masterGain = null;
      this.muted = false;
      this.volume = 0.5;
      this.musicTimer = 0;
      this.musicStep = 0;
      this.stepSoundTimer = 0;
      this.gyroSoundTimer = 0;

      // Progression state (localStorage)
      this.progress = this.loadProgress();
      this.selectedLevel = 1;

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
      this.level = 1;
      this.objectiveCount = 0;
      this.objectiveTarget = 5;
      this.stability = 100;
      this.criticalTimer = 0;
      this.criticalDuration = 3.0;
      this.balanceState = "stable"; // "stable" | "warning" | "unstable"
      this.tiltAngle = 0;
      this.tiltVelocity = 0;
      this.platformInertia = 1.4;

      // Interactive Switches connected to Gyroscope Nodes
      this.lastUsedSwitchId = 0;
      this.switches = [
        { id: 0, label: "S1: Outer", key: "Z", on: true, anim: 1, lockedTimer: 0, x: -75, y: 0 },
        { id: 1, label: "S2: Mid", key: "X", on: true, anim: 1, lockedTimer: 0, x: 0, y: 0 },
        { id: 2, label: "S3: Inner", key: "C", on: true, anim: 1, lockedTimer: 0, x: 75, y: 0 }
      ];

      // Level 1 Guided Tutorial
      this.tutorialStep = 0; // 0..3, 4 = complete
      this.tutorialSteps = [
        "Tutorial 1/4: Move with A/D or ←/→ and jump with W/↑",
        "Tutorial 2/4: Adjust Gyroscope with Q/E (or 1-3) to balance",
        "Tutorial 3/4: Toggle a Switch with Z/X/C or click",
        "Tutorial 4/4: Tend the Bonsai/Pond/Flowers (S/↓/E) to stabilize!"
      ];

      // Overgrowing Branch Knocks (obstacles)
      this.branchKnocks = [
        { x: -58, y: -25, growth: 0.2, speed: 0.14, cooldown: 0 },
        { x: 66, y: -25, growth: 0.0, speed: 0.12, cooldown: 0 }
      ];

      // Periodic EMP Pulses
      this.empTimer = 11.0;
      this.empPulseAnim = 0;

      // External Jolt Events
      this.joltTimer = 6.0;
      this.joltWarningTimer = 0;
      this.joltDirection = 1; // -1 left, 1 right
      this.joltIntensity = 0.9;
      this.screenShake = 0;
      this.joltRecoveryPending = false;
      this.gyroSpin = 0;
      this.inputTilt = 0;
      this.canopyWeight = 0.25; // Canopy imbalance torque
      this.keys = { left: false, right: false, up: false, down: false, gyroLeft: false, gyroRight: false };

      // Interactive 3-ring Gyroscope Gimbal Array
      this.gyro = {
        active: true,
        selectedRing: 0,
        rings: [
          { name: "Outer", radiusX: 185, radiusY: 46, angle: 0, spin: 0, speed: 1.6 },
          { name: "Middle", radiusX: 152, radiusY: 36, angle: 0, spin: 0, speed: -2.4 },
          { name: "Inner", radiusX: 118, radiusY: 26, angle: 0, spin: 0, speed: 3.5 }
        ]
      };

      // Playable Fantasy Gardener character
      this.gardener = {
        x: -10,
        y: -25,
        vx: 0,
        vy: 0,
        width: 20,
        height: 36,
        facing: 1,
        onGround: true,
        walkCycle: 0,
        idleCycle: 0,
        interactTimer: 0
      };

      // Platforms on the central terrace (local coordinates)
      this.platforms = [
        { x: -145, y: -25, w: 290, h: 12 }, // Main terrace ground
        { x: -95, y: -62, w: 56, h: 8 },   // Left stone ledge
        { x: 52, y: -68, w: 62, h: 8 },    // Right stone ledge
        { x: -32, y: -102, w: 64, h: 8, minLevel: 2 } // Level 2+ upper bridge
      ];

      // Interactive environment spots
      this.interactSpots = [
        { id: "pond", x: -86, y: -24, label: "Pond" },
        { id: "bonsai", x: 18, y: -28, label: "Bonsai" },
        { id: "flowers", x: 98, y: -25, label: "Flowers" }
      ];
      this.particles = [];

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
      this.updateLevelButtons();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    loadProgress() {
      try {
        const raw = localStorage.getItem("g0950_bonsai_progress");
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return { unlockedLevel: 1, completedLevels: [] };
    }

    saveProgress() {
      try {
        localStorage.setItem("g0950_bonsai_progress", JSON.stringify(this.progress));
      } catch (_) {}
    }

    updateLevelButtons() {
      const l1Done = this.progress.completedLevels.includes(1);
      const l2Unlocked = this.progress.unlockedLevel >= 2;
      const l2Done = this.progress.completedLevels.includes(2);

      this.btnLevel1.textContent = l1Done ? "Level 1: Starter ✓" : "Level 1: Starter";
      this.btnLevel1.classList.toggle("active", this.selectedLevel === 1);

      this.btnLevel2.disabled = !l2Unlocked;
      this.btnLevel2.textContent = !l2Unlocked
        ? "Level 2: Locked"
        : l2Done
        ? "Level 2: Multi-Node ✓"
        : "Level 2: Multi-Node";
      this.btnLevel2.classList.toggle("active", this.selectedLevel === 2);
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resize());
      this.btnStart.addEventListener("click", () => this.startGame(this.selectedLevel));
      this.btnResume.addEventListener("click", () => this.togglePause());
      this.btnNext.addEventListener("click", () => this.startGame(Math.min(2, this.level + 1)));
      this.btnMenu.addEventListener("click", () => this.returnToMenu());

      this.menuTabsEl.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tab = btn.dataset.tab;
          const isAlready = btn.classList.contains("active");
          this.menuTabsEl.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
          if (isAlready) {
            this.menuInfoEl.classList.add("hidden");
            return;
          }
          btn.classList.add("active");
          this.menuInfoEl.classList.remove("hidden");
          if (tab === "howto") {
            this.menuInfoEl.innerHTML =
              "Move with <b>A/D</b> or <b>←/→</b>, jump with <b>W/↑</b>. Rotate gyroscope rings with <b>Q/E</b> (select <b>1-3</b>), toggle switches with <b>Z/X/C</b>, and tend the garden with <b>S/↓/E</b>.";
          } else if (tab === "settings") {
            this.menuInfoEl.innerHTML =
              "Use the header <b>Volume Slider</b> and <b>🔊 Mute</b> button to adjust audio at any time.";
          } else if (tab === "credits") {
            this.menuInfoEl.innerHTML =
              "<b>G0950: Bonsai Gyroscope</b> — 2D HTML5 Canvas Fantasy Balance Game.";
          }
        });
      });
      this.btnLevel1.addEventListener("click", () => {
        this.selectedLevel = 1;
        this.updateLevelButtons();
      });
      this.btnLevel2.addEventListener("click", () => {
        if (this.progress.unlockedLevel >= 2) {
          this.selectedLevel = 2;
          this.updateLevelButtons();
        }
      });
      this.btnPause.addEventListener("click", () => this.togglePause());
      this.btnMute.addEventListener("click", () => this.toggleMute());
      this.volumeSlider.addEventListener("input", (e) => {
        this.volume = parseFloat(e.target.value);
        if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.volume;
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.keys.left = true;
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.keys.right = true;
        if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") this.keys.up = true;
        if (e.key === "q" || e.key === "Q") this.keys.gyroLeft = true;
        if (e.key === "e" || e.key === "E") this.keys.gyroRight = true;
        if (e.key === "g" || e.key === "G" || e.key === "Shift") {
          this.gyro.active = !this.gyro.active;
        }
        if (e.key === "1") this.gyro.selectedRing = 0;
        if (e.key === "2") this.gyro.selectedRing = 1;
        if (e.key === "3") this.gyro.selectedRing = 2;
        if (e.key === "z" || e.key === "Z") this.toggleSwitch(0);
        if (e.key === "x" || e.key === "X") this.toggleSwitch(1);
        if (e.key === "c" || e.key === "C") this.toggleSwitch(2);
        if (e.key === "ArrowDown" || e.key === "s" || e.key === "S" || e.key === "e" || e.key === "E") {
          this.keys.down = true;
          this.tryInteract();
        }
        if ((e.key === " " || e.key === "Escape") && (this.state === "playing" || this.state === "paused")) {
          this.togglePause();
        }
      });

      window.addEventListener("keyup", (e) => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.keys.left = false;
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.keys.right = false;
        if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") this.keys.up = false;
        if (e.key === "q" || e.key === "Q") this.keys.gyroLeft = false;
        if (e.key === "e" || e.key === "E") this.keys.gyroRight = false;
        if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
          this.keys.down = false;
        }
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (this.state !== "playing") return;
        const rect = this.canvas.getBoundingClientRect();
        const normalizedX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.inputTilt = Math.max(-1, Math.min(1, normalizedX));
      });

      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.state !== "playing") return;
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const baseY = this.height - 46;
        const baseX = this.width * 0.5;
        for (const sw of this.switches) {
          const sx = baseX + sw.x;
          if (Math.abs(px - sx) <= 32 && Math.abs(py - baseY) <= 18) {
            this.toggleSwitch(sw.id);
            break;
          }
        }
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

    startGame(level = this.selectedLevel) {
      this.unlockAudio();
      this.level = level;
      this.selectedLevel = level;
      this.score = 0;
      this.objectiveCount = 0;
      this.objectiveTarget = level === 1 ? 5 : 7;
      this.tutorialStep = level === 1 ? 0 : 4;
      this.stability = 100;
      this.criticalTimer = 0;
      this.tiltAngle = 0.04;
      this.tiltVelocity = 0;
      this.inputTilt = 0;
      this.canopyWeight = 0.2;
      this.state = "playing";
      this.gardener.x = -10;
      this.gardener.y = -25;
      this.gardener.vx = 0;
      this.gardener.vy = 0;
      this.gardener.onGround = true;
      this.particles = [];
      for (const sw of this.switches) {
        sw.on = true;
        sw.lockedTimer = 0;
      }
      this.btnPause.textContent = "Pause";
      this.btnResume.classList.add("hidden");
      this.btnNext.classList.add("hidden");
      this.btnMenu.classList.add("hidden");
      this.levelSelectEl.classList.add("hidden");
      this.menuTabsEl.classList.add("hidden");
      this.menuInfoEl.classList.add("hidden");
      this.overlay.classList.add("hidden");
      this.updateHUD();
    }

    returnToMenu() {
      this.state = "menu";
      this.overlayTitle.textContent = "Bonsai Gyroscope";
      this.overlaySubtitle.textContent = "Select a level and stabilize the floating bonsai terrace.";
      this.btnStart.textContent = "Play";
      this.btnResume.classList.add("hidden");
      this.btnNext.classList.add("hidden");
      this.btnMenu.classList.add("hidden");
      this.levelSelectEl.classList.remove("hidden");
      this.menuTabsEl.classList.remove("hidden");
      this.updateLevelButtons();
      this.overlay.classList.remove("hidden");
    }

    togglePause() {
      if (this.state === "playing") {
        this.state = "paused";
        this.btnPause.textContent = "Resume";
        this.overlayTitle.textContent = "Paused";
        this.overlaySubtitle.textContent = "Take a breath. Press Resume or Space to continue.";
        this.btnResume.classList.remove("hidden");
        this.btnStart.textContent = "Restart Level";
        this.btnMenu.classList.remove("hidden");
        this.levelSelectEl.classList.add("hidden");
        this.menuTabsEl.classList.add("hidden");
        this.menuInfoEl.classList.add("hidden");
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

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      if (this.state !== "playing") return;

      this.updateGardener(dt);
      // Update tutorial progress in Level 1
      if (this.level === 1 && this.tutorialStep < 4) {
        if (this.tutorialStep === 0 && (this.keys.left || this.keys.right || this.keys.up)) {
          this.tutorialStep = 1;
        } else if (this.tutorialStep === 1 && (this.keys.gyroLeft || this.keys.gyroRight)) {
          this.tutorialStep = 2;
        }
      }
      this.updateJolts(dt);
      this.updateEMP(dt);
      this.updateBranchKnocks(dt);
      this.updateAudio(dt);

      // Update gyroscope gimbal rings
      const ring = this.gyro.rings[this.gyro.selectedRing];
      if (this.keys.gyroLeft) ring.angle = Math.max(-0.8, ring.angle - 1.4 * dt);
      if (this.keys.gyroRight) ring.angle = Math.min(0.8, ring.angle + 1.4 * dt);

      let gyroCounterTorque = 0;
      for (let i = 0; i < this.gyro.rings.length; i++) {
        const r = this.gyro.rings[i];
        const sw = this.switches[i];
        // Smoothly animate switch lever
        sw.anim += ((sw.on ? 1 : 0) - sw.anim) * Math.min(1, dt * 12);

        const nodeActive = this.gyro.active && sw.on;
        r.spin += dt * r.speed * (nodeActive ? 2.2 : 0.4);
        if (nodeActive) {
          gyroCounterTorque += r.angle * 1.35;
        }
      }

      // Canopy grows slightly over time, adding subtle imbalance until pruned
      this.canopyWeight = Math.min(0.65, this.canopyWeight + dt * 0.015);

      let control = this.inputTilt;
      if (this.keys.left) control -= 0.4;
      if (this.keys.right) control += 0.4;
      control = Math.max(-1, Math.min(1, control));

      // Balance calculation: gravity + gardener + canopy weight vs gyroscope counter-torque
      const gardenerTorque = (this.gardener.x / 145) * 0.75;
      const gravityTorque = Math.sin(this.tiltAngle) * 3.0;
      const netTorque = gravityTorque + control * 1.4 + gardenerTorque + this.canopyWeight - gyroCounterTorque;
      const angularAccel = netTorque / this.platformInertia;
      const damping = -this.tiltVelocity * (this.gyro.active ? 2.1 : 1.15);

      this.tiltVelocity += (angularAccel + damping) * dt;
      this.tiltVelocity = Math.max(-2.5, Math.min(2.5, this.tiltVelocity));
      this.tiltAngle += this.tiltVelocity * dt;

      // Smoothly classify stable vs unstable states
      const absTilt = Math.abs(this.tiltAngle);
      if (absTilt < 0.22 && Math.abs(this.tiltVelocity) < 0.25) {
        this.balanceState = "stable";
      } else if (absTilt < 0.5) {
        this.balanceState = "warning";
      } else {
        this.balanceState = "unstable";
      }

      const tiltRatio = Math.min(1, absTilt / 0.85);
      this.stability = Math.max(0, Math.round((1 - tiltRatio) * 100));
      this.score += dt * (this.balanceState === "stable" ? 14 : 8);

      // Critical stability duration check
      if (this.stability <= 15) {
        this.criticalTimer += dt;
      } else {
        this.criticalTimer = Math.max(0, this.criticalTimer - dt * 2);
      }

      // WIN condition: all objectives completed & platform stable
      if (this.objectiveCount >= this.objectiveTarget && this.balanceState === "stable") {
        this.triggerVictory();
        return;
      }

      // LOSE condition: extreme tilt or critical stability duration exceeded
      if (absTilt >= 0.85 || this.criticalTimer >= this.criticalDuration) {
        this.triggerGameOver();
      }

      this.updateHUD();
    }

    triggerVictory() {
      this.state = "victory";
      if (!this.progress.completedLevels.includes(this.level)) {
        this.progress.completedLevels.push(this.level);
      }
      if (this.level === 1 && this.progress.unlockedLevel < 2) {
        this.progress.unlockedLevel = 2;
      }
      this.saveProgress();
      this.updateLevelButtons();

      this.overlayTitle.textContent = `Level ${this.level} Complete!`;
      this.overlaySubtitle.textContent = `Terrace stabilized! Score: ${Math.floor(this.score)}`;
      this.btnResume.classList.add("hidden");
      this.menuTabsEl.classList.add("hidden");
      this.menuInfoEl.classList.add("hidden");
      this.playTone(523.25, 0.14, "triangle", 0.25);
      setTimeout(() => this.playTone(659.25, 0.14, "triangle", 0.25), 110);
      setTimeout(() => this.playTone(783.99, 0.28, "triangle", 0.28), 220);

      // Celebratory victory particles
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2;
        const spd = 45 + Math.random() * 90;
        this.particles.push({
          x: 0,
          y: -40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          life: 1.0 + Math.random() * 0.6,
          color: i % 2 === 0 ? "#ffd180" : "#8fd49c"
        });
      }
      this.btnStart.textContent = "Restart Level";
      if (this.level < 2) {
        this.btnNext.classList.remove("hidden");
      } else {
        this.btnNext.classList.add("hidden");
      }
      this.btnMenu.classList.remove("hidden");
      this.levelSelectEl.classList.add("hidden");
      this.overlay.classList.remove("hidden");
      this.updateHUD();
    }

    triggerGameOver() {
      this.state = "gameover";
      this.playTone(220, 0.22, "sawtooth", 0.18);
      setTimeout(() => this.playTone(164.81, 0.35, "sawtooth", 0.18), 160);
      this.overlayTitle.textContent = "Balance Lost";
      this.overlaySubtitle.textContent = `Final Score: ${Math.floor(this.score)}`;
      this.btnStart.textContent = "Restart Level";
      this.btnResume.classList.add("hidden");
      this.btnNext.classList.add("hidden");
      this.btnMenu.classList.remove("hidden");
      this.levelSelectEl.classList.add("hidden");
      this.menuTabsEl.classList.add("hidden");
      this.menuInfoEl.classList.add("hidden");
      this.overlay.classList.remove("hidden");
      this.updateHUD();
    }

    updateHUD() {
      this.hudLevel.textContent = `${this.level}`;
      this.hudStability.textContent = `${this.stability}%`;
      this.hudStability.style.color =
        this.stability < 35 ? "#e06c75" : this.stability < 65 ? "#d9b26f" : "#7fb685";

      const ringDeg = Math.round((this.gyro.rings[this.gyro.selectedRing].angle * 180) / Math.PI);
      this.hudGyro.textContent = `${ringDeg >= 0 ? "+" : ""}${ringDeg}°`;
      this.hudEmp.textContent = `${Math.max(0, this.empTimer).toFixed(1)}s`;
      this.hudEmp.style.color = this.empTimer <= 2.5 ? "#6ed3cf" : "#eef3ee";

      this.hudSwitches.textContent = this.switches
        .map((sw) => (sw.lockedTimer > 0 ? "✕" : sw.on ? "●" : "○"))
        .join(" ");
      this.hudObjective.textContent = `${this.objectiveCount}/${this.objectiveTarget}`;
      this.hudScore.textContent = `${Math.floor(this.score)}`;
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      if (this.screenShake > 0) {
        const sx = (Math.random() - 0.5) * this.screenShake * 14;
        const sy = (Math.random() - 0.5) * this.screenShake * 14;
        ctx.translate(sx, sy);
      }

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
      this.drawPlatforms(ctx);
      this.drawWaterAndWaterfall(ctx);
      this.drawGrassAndFlowers(ctx);
      this.drawBonsaiTree(ctx, 18, -28, 1.0);
      this.drawBranchKnocks(ctx);
      this.drawGardener(ctx);
      this.drawParticles(ctx);
      ctx.restore();

      ctx.restore();

      // 6. Foreground Glowing Fireflies
      this.drawFireflies(ctx, w, h);

      // 7. Jolt Warning Indicator
      this.drawJoltWarning(ctx, w, h);

      // 8. Interactive Switch Panel, EMP HUD & Tutorial
      this.drawSwitches(ctx, w, h);
      this.drawEMP(ctx, w, h);
      this.drawTutorial(ctx, w, h);

      ctx.restore();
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
      const isLow = this.stability < 35;
      const baseColor = isLow ? "#e06c75" : this.gyro.active ? "#7fb685" : "#d9b26f";

      for (let i = 0; i < this.gyro.rings.length; i++) {
        const r = this.gyro.rings[i];
        const isSelected = i === this.gyro.selectedRing;

        ctx.save();
        ctx.translate(0, 14);
        ctx.rotate(r.angle);

        ctx.strokeStyle = isSelected ? "#f9efd6" : baseColor;
        ctx.globalAlpha = isSelected ? 0.95 : 0.6;
        ctx.lineWidth = isSelected ? 4 : 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, r.radiusX, r.radiusY, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Orbiting gyroscope node on each ring
        const orbX = Math.cos(r.spin) * r.radiusX;
        const orbY = Math.sin(r.spin) * r.radiusY;
        ctx.fillStyle = this.gyro.active ? "#8fd49c" : "#f9efd6";
        ctx.beginPath();
        ctx.arc(orbX, orbY, isSelected ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
      ctx.globalAlpha = 1;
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

      // Cloud-pruned foliage pads with gentle wind sway
      const pads = [
        { x: -58, y: -76, rx: 34, ry: 16, c1: "#4e8a62", c2: "#7ec48c", phase: 0 },
        { x: 54, y: -100, rx: 32, ry: 15, c1: "#4e8a62", c2: "#7ec48c", phase: 1.4 },
        { x: -10, y: -116, rx: 46, ry: 21, c1: "#58996c", c2: "#8fd49c", phase: 2.6 }
      ];

      for (const pad of pads) {
        const swayX = Math.sin(this.elapsed * 1.7 + pad.phase) * 2.5;
        ctx.fillStyle = pad.c1;
        ctx.beginPath();
        ctx.ellipse(pad.x + swayX, pad.y + 4, pad.rx, pad.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pad.c2;
        ctx.beginPath();
        ctx.ellipse(pad.x - 4 + swayX * 1.2, pad.y - 2, pad.rx * 0.85, pad.ry * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    updateGardener(dt) {
      const g = this.gardener;
      const moveSpeed = 140;
      const accel = 950;
      const friction = 820;
      const gravity = 520;
      const jumpForce = -235;

      let moveDir = 0;
      if (this.keys.left) moveDir -= 1;
      if (this.keys.right) moveDir += 1;

      if (moveDir !== 0) {
        g.vx += moveDir * accel * dt;
        g.vx = Math.max(-moveSpeed, Math.min(moveSpeed, g.vx));
        g.facing = moveDir;
      } else {
        if (Math.abs(g.vx) <= friction * dt) {
          g.vx = 0;
        } else {
          g.vx -= Math.sign(g.vx) * friction * dt;
        }
      }

      // Slope-induced gravity when standing on a tilted platform
      if (g.onGround) {
        g.vx += Math.sin(this.tiltAngle) * gravity * 0.55 * dt;
      }

      if (this.keys.up && g.onGround) {
        g.vy = jumpForce;
        g.onGround = false;
      }

      g.vy += gravity * dt;

      const prevY = g.y;
      g.x += g.vx * dt;
      g.y += g.vy * dt;

      // Character horizontal boundaries
      const minX = -142;
      const maxX = 142;
      if (g.x < minX) {
        g.x = minX;
        g.vx = 0;
      } else if (g.x > maxX) {
        g.x = maxX;
        g.vx = 0;
      }

      // Platform collision detection (one-way top-down landing)
      g.onGround = false;
      for (const plat of this.platforms) {
        if (plat.minLevel && this.level < plat.minLevel) continue;
        const withinX = g.x + g.width * 0.35 >= plat.x && g.x - g.width * 0.35 <= plat.x + plat.w;
        if (withinX && g.vy >= 0 && prevY <= plat.y && g.y >= plat.y) {
          g.y = plat.y;
          g.vy = 0;
          g.onGround = true;
          break;
        }
      }

      // Animations
      if (Math.abs(g.vx) > 8 && g.onGround) {
        g.walkCycle += dt * 11;
      } else {
        g.idleCycle += dt * 3;
      }

      if (g.interactTimer > 0) {
        g.interactTimer = Math.max(0, g.interactTimer - dt);
      }
    }

    tryInteract() {
      if (this.state !== "playing") return;
      const g = this.gardener;
      for (const spot of this.interactSpots) {
        if (Math.abs(g.x - spot.x) < 36 && Math.abs(g.y - spot.y) < 30) {
          g.interactTimer = 0.45;
          this.score += 25;
          this.objectiveCount = Math.min(this.objectiveTarget, this.objectiveCount + 1);
          this.stability = Math.min(100, this.stability + 5);
          if (spot.id === "bonsai") {
            this.canopyWeight = Math.max(0, this.canopyWeight - 0.25);
            for (const b of this.branchKnocks) {
              b.growth = Math.max(0, b.growth - 0.6);
            }
          }
          this.tiltVelocity *= 0.6;
          for (let i = 0; i < 12; i++) {
            this.particles.push({
              x: spot.x + (Math.random() - 0.5) * 16,
              y: spot.y - 8,
              vx: (Math.random() - 0.5) * 55,
              vy: -25 - Math.random() * 45,
              life: 0.6 + Math.random() * 0.4,
              color: spot.id === "pond" ? "#6ed3cf" : "#8fd49c"
            });
          }
          break;
        }
      }
    }

    drawPlatforms(ctx) {
      for (let i = 1; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        if (p.minLevel && this.level < p.minLevel) continue;
        ctx.fillStyle = "#5c7069";
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 4);
        ctx.fill();
        ctx.fillStyle = "#6aa876";
        ctx.fillRect(p.x + 2, p.y, p.w - 4, 3);
      }
    }

    drawGardener(ctx) {
      const g = this.gardener;
      const isWalking = Math.abs(g.vx) > 8 && g.onGround;
      const bob = isWalking ? Math.abs(Math.sin(g.walkCycle)) * -3 : Math.sin(g.idleCycle) * 1.5;
      const legSwing = isWalking ? Math.sin(g.walkCycle) * 5 : 0;

      ctx.save();
      ctx.translate(g.x, g.y + bob);
      ctx.scale(g.facing, 1);

      // Legs
      ctx.strokeStyle = "#2b3a33";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.lineTo(-3 + legSwing, 0);
      ctx.moveTo(3, -10);
      ctx.lineTo(3 - legSwing, 0);
      ctx.stroke();

      // Fantasy gardener cloak/robe
      ctx.fillStyle = "#3f7058";
      ctx.beginPath();
      ctx.moveTo(-9, -8);
      ctx.lineTo(9, -8);
      ctx.lineTo(6, -24);
      ctx.lineTo(-6, -24);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = "#f4dcc4";
      ctx.beginPath();
      ctx.arc(0, -28, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Wide-brimmed conical gardener hat
      ctx.fillStyle = "#d9b26f";
      ctx.beginPath();
      ctx.moveTo(-12, -31);
      ctx.lineTo(12, -31);
      ctx.lineTo(0, -41);
      ctx.closePath();
      ctx.fill();

      // Glowing lantern / staff
      const armTilt = g.interactTimer > 0 ? 0.5 : isWalking ? Math.cos(g.walkCycle) * 0.2 : 0;
      ctx.save();
      ctx.translate(6, -18);
      ctx.rotate(armTilt);
      ctx.strokeStyle = "#8c6d53";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(4, -10);
      ctx.stroke();
      ctx.fillStyle = "#ffd180";
      ctx.beginPath();
      ctx.arc(4, -11, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    drawParticles(ctx) {
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    updateJolts(dt) {
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 2.8);
      }

      if (this.joltRecoveryPending && this.balanceState === "stable") {
        this.joltRecoveryPending = false;
        this.score += 40;
      }

      if (this.joltWarningTimer > 0) {
        this.joltWarningTimer -= dt;
        if (this.joltWarningTimer <= 0) {
          // Trigger external jolt
          this.tiltVelocity += this.joltDirection * this.joltIntensity;
          this.screenShake = 0.85;
          this.joltRecoveryPending = true;
          this.joltTimer = this.level >= 2 ? 4.0 + Math.random() * 3.0 : 5.5 + Math.random() * 4.5;
        }
      } else {
        this.joltTimer -= dt;
        if (this.joltTimer <= 0) {
          this.joltDirection = Math.random() > 0.5 ? 1 : -1;
          this.joltIntensity = this.level === 1 ? 0.45 + Math.random() * 0.25 : 0.85 + Math.random() * 0.6;
          this.joltWarningTimer = this.level >= 2 ? 1.3 : 1.8;
        }
      }
    }

    drawJoltWarning(ctx, w, h) {
      if (this.joltWarningTimer <= 0 || this.state !== "playing") return;
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 14);
      const arrow = this.joltDirection > 0 ? "→" : "←";
      ctx.save();
      ctx.fillStyle = `rgba(224, 108, 117, ${pulse})`;
      ctx.font = "700 15px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`⚡ EXTERNAL JOLT INCOMING ${arrow} (Use Gyroscope!)`, w * 0.5, 42);
      ctx.restore();
    }

    toggleSwitch(index) {
      const sw = this.switches[index];
      if (!sw || sw.lockedTimer > 0) return;
      sw.on = !sw.on;
      this.lastUsedSwitchId = index;
      this.playTone(sw.on ? 620 : 380, 0.08, "sine", 0.2);
      if (this.level === 1 && this.tutorialStep === 2) {
        this.tutorialStep = 3;
      }
    }

    drawTutorial(ctx, w, h) {
      if (this.state !== "playing" || this.level !== 1 || this.tutorialStep >= 4) return;
      const text = this.tutorialSteps[this.tutorialStep];
      ctx.save();
      ctx.font = "600 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      const padX = 16;
      const textW = ctx.measureText(text).width + padX * 2;
      ctx.fillStyle = "rgba(23, 32, 28, 0.85)";
      ctx.strokeStyle = "#7fb685";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(w * 0.5 - textW * 0.5, 14, textW, 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#eef3ee";
      ctx.fillText(text, w * 0.5, 33);
      ctx.restore();
    }

    updateEMP(dt) {
      if (this.empPulseAnim > 0) {
        this.empPulseAnim = Math.max(0, this.empPulseAnim - dt * 1.8);
      }

      for (const sw of this.switches) {
        if (sw.lockedTimer > 0) {
          sw.lockedTimer = Math.max(0, sw.lockedTimer - dt);
        }
      }

      this.empTimer -= dt;
      if (this.empTimer <= 0) {
        const target = this.switches[this.lastUsedSwitchId];
        if (target) {
          target.lockedTimer = this.level >= 2 ? 5.5 : 4.5;
        }
        this.empPulseAnim = 1.0;
        this.playTone(880, 0.15, "square", 0.14);
        this.empTimer = this.level >= 2 ? 8.0 + Math.random() * 2.5 : 11.0 + Math.random() * 3.0;
      }
    }

    drawEMP(ctx, w, h) {
      if (this.state !== "playing" && this.state !== "paused") return;

      // HUD EMP Countdown
      const isWarning = this.empTimer <= 2.5;
      ctx.save();
      ctx.font = "700 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = isWarning ? "#6ed3cf" : "rgba(238, 243, 238, 0.75)";
      ctx.fillText(`⚡ EMP: ${Math.max(0, this.empTimer).toFixed(1)}s`, 18, 28);

      // Expanding electric shockwave on pulse
      if (this.empPulseAnim > 0) {
        const radius = (1 - this.empPulseAnim) * Math.min(w, h) * 0.55;
        ctx.strokeStyle = `rgba(110, 211, 207, ${this.empPulseAnim * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.62, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawSwitches(ctx, w, h) {
      if (this.state !== "playing" && this.state !== "paused") return;
      const baseY = h - 46;
      const baseX = w * 0.5;

      ctx.save();
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";

      for (const sw of this.switches) {
        const sx = baseX + sw.x;
        ctx.fillStyle = "rgba(23, 32, 28, 0.88)";
        ctx.strokeStyle = sw.lockedTimer > 0 ? "#6ed3cf" : sw.on ? "#7fb685" : "rgba(182, 209, 184, 0.25)";
        ctx.lineWidth = sw.lockedTimer > 0 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.roundRect(sx - 32, baseY - 16, 64, 32, 8);
        ctx.fill();
        ctx.stroke();

        // Animated toggle knob
        const knobX = sx - 12 + sw.anim * 24;
        ctx.fillStyle = sw.lockedTimer > 0 ? "#6ed3cf" : sw.on ? "#8fd49c" : "#9eb0a2";
        ctx.beginPath();
        ctx.arc(knobX, baseY + 4, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = sw.lockedTimer > 0 ? "#6ed3cf" : "#eef3ee";
        const labelText = sw.lockedTimer > 0 ? `LOCK ${sw.lockedTimer.toFixed(1)}s` : `${sw.label} [${sw.key}]`;
        ctx.fillText(labelText, sx, baseY - 4);
      }
      ctx.restore();
    }

    updateBranchKnocks(dt) {
      const g = this.gardener;
      const growthMult = this.level >= 2 ? 1.6 : 1.0;
      for (const b of this.branchKnocks) {
        if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);
        b.growth = Math.min(1, b.growth + b.speed * growthMult * dt);

        // Collision detection when branch is overgrown
        if (b.growth > 0.65 && b.cooldown <= 0) {
          const hitX = Math.abs(g.x - b.x) < 16;
          const hitY = g.y > b.y - 18;
          if (hitX && hitY) {
            const pushDir = g.x >= b.x ? 1 : -1;
            g.vx = pushDir * 175;
            g.vy = -110;
            g.onGround = false;
            this.stability = Math.max(0, this.stability - 6);
            this.tiltVelocity += pushDir * 0.25;
            b.cooldown = 1.0;
          }
        }
      }
    }

    drawBranchKnocks(ctx) {
      for (const b of this.branchKnocks) {
        if (b.growth <= 0.05) continue;
        const h = b.growth * 22;
        ctx.save();
        ctx.strokeStyle = b.growth > 0.65 ? "#e06c75" : "#5c4332";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.quadraticCurveTo(b.x + 6, b.y - h * 0.5, b.x - 4, b.y - h);
        ctx.stroke();

        ctx.fillStyle = b.growth > 0.65 ? "#ffd180" : "#6aa876";
        ctx.beginPath();
        ctx.arc(b.x - 4, b.y - h, 5 * b.growth, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    unlockAudio() {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.audioCtx = new AudioCtx();
        this.masterGain = this.audioCtx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.audioCtx.destination);
      }
      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }
    }

    toggleMute() {
      this.unlockAudio();
      this.muted = !this.muted;
      this.btnMute.textContent = this.muted ? "🔇" : "🔊";
      if (this.masterGain) {
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
      }
    }

    playTone(freq, duration = 0.12, type = "sine", gainVal = 0.15) {
      if (!this.audioCtx || this.muted || this.audioCtx.state !== "running") return;
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration);
    }

    updateAudio(dt) {
      if (!this.audioCtx || this.muted) return;

      // Gentle pentatonic fantasy background music
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
        const freq = notes[this.musicStep % notes.length];
        this.playTone(freq, 0.45, "sine", 0.06);
        this.musicStep += 1;
        this.musicTimer = 0.75;
      }

      // Walking footstep sound
      if (Math.abs(this.gardener.vx) > 20 && this.gardener.onGround) {
        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.playTone(140, 0.05, "triangle", 0.08);
          this.stepSoundTimer = 0.28;
        }
      }

      // Gyroscope rotation sound
      if (this.keys.gyroLeft || this.keys.gyroRight) {
        this.gyroSoundTimer -= dt;
        if (this.gyroSoundTimer <= 0) {
          this.playTone(210, 0.08, "sine", 0.07);
          this.gyroSoundTimer = 0.16;
        }
      }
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
