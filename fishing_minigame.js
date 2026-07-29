/* Stardew Valley Fishing Minigame Engine - Smoother & More Forgiving Physics */
class FishingMinigameEngine {
  constructor() {
    this.active = false;
    this.trackHeight = 280;
    this.barHeight = 90; // Slightly larger green bar for easier control
    this.fishHeight = 30;

    this.barY = 100; // Position from bottom (0 = bottom)
    this.barVy = 0;
    this.gravity = 0.35; // Smoother gravity
    this.lift = 0.60;    // Smoother lift
    this.maxSpeed = 6.5;
    this.bounceFactor = 0.25;

    this.fishY = 140;
    this.fishVy = 0;
    this.fishTargetY = 140;
    this.fishMoveTimer = 0;

    this.progress = 40; // Starts at 40% for a head start
    this.targetFish = null;
    this.isMouseDown = false;

    this.onCompleteCallback = null;
  }

  startMinigame(fishData, onComplete) {
    this.targetFish = fishData;
    this.onCompleteCallback = onComplete;
    this.active = true;

    // Reset physics
    this.barY = 60;
    this.barVy = 0;
    this.fishY = 140;
    this.fishTargetY = 140;
    this.progress = 45;
    this.isMouseDown = false;

    // Update DOM UI elements
    const container = document.getElementById('fishing-minigame-container');
    if (container) {
      container.style.display = 'flex';
    }

    const fishIcon = document.getElementById('minigame-fish-icon');
    if (fishIcon) {
      fishIcon.textContent = fishData.icon || '🐟';
    }

    const fishNameEl = document.getElementById('target-fish-name');
    if (fishNameEl) {
      fishNameEl.textContent = fishData.name;
    }

    const fishTypeEl = document.getElementById('target-fish-type');
    if (fishTypeEl) {
      fishTypeEl.textContent = `${fishData.weightCategory} (${fishData.weight} kg)`;
    }

    // Attach mouse listeners
    this.handleMouseDown = (e) => {
      this.isMouseDown = true;
      if (window.soundEngine) window.soundEngine.playReelClick();
    };
    this.handleMouseUp = (e) => {
      this.isMouseDown = false;
    };

    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('touchstart', this.handleMouseDown);
    window.addEventListener('touchend', this.handleMouseUp);
  }

  update() {
    if (!this.active || !this.targetFish) return;

    // 1. Green Bar Physics (Hold mouse -> UP, Release -> DOWN)
    if (this.isMouseDown) {
      this.barVy += this.lift;
    } else {
      this.barVy -= this.gravity;
    }

    // Cap velocity
    this.barVy = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, this.barVy));
    this.barY += this.barVy;

    // Boundaries check (0 to trackHeight - barHeight)
    const maxY = this.trackHeight - this.barHeight;
    if (this.barY <= 0) {
      this.barY = 0;
      this.barVy = -this.barVy * this.bounceFactor;
    } else if (this.barY >= maxY) {
      this.barY = maxY;
      this.barVy = -this.barVy * this.bounceFactor;
    }

    // 2. Target Fish AI Movement (Significantly smoother & slower)
    this.updateFishAI();

    // 3. Catch Progress calculation
    const barTop = this.barY + this.barHeight;
    const barBottom = this.barY;
    const fishCenter = this.fishY + this.fishHeight / 2;

    const isInsideBar = fishCenter >= barBottom && fishCenter <= barTop;

    if (isInsideBar) {
      // Faster, satisfying fill rate
      this.progress += 0.60;
      if (window.particleEngine && Math.random() < 0.2) {
        window.particleEngine.spawnBubbles(window.innerWidth / 2, window.innerHeight / 2 - 40, 1);
      }
    } else {
      // Forgiving decay rate
      this.progress -= 0.22;
    }

    this.progress = Math.max(0, Math.min(100, this.progress));

    // Update UI elements
    this.renderUI(isInsideBar);

    // Check Win/Loss conditions
    if (this.progress >= 100) {
      this.endMinigame(true);
    } else if (this.progress <= 0) {
      this.endMinigame(false);
    }
  }

  updateFishAI() {
    const maxY = this.trackHeight - this.fishHeight;
    this.fishMoveTimer++;

    const category = this.targetFish.category; // 'small', 'medium', 'big'

    let changeInterval = 120; // 2 seconds
    let moveSpeed = 0.02;     // Slower, smooth drift

    if (category === 'small') {
      changeInterval = 130;
      moveSpeed = 0.015;
    } else if (category === 'medium') {
      changeInterval = 90;
      moveSpeed = 0.030;
    } else if (category === 'big') {
      changeInterval = 60;
      moveSpeed = 0.050; // Moderate speed, predictable
    }

    if (this.fishMoveTimer > changeInterval) {
      this.fishMoveTimer = 0;
      this.fishTargetY = Math.random() * maxY;
    }

    // Smooth lerp towards target (slow & gentle)
    this.fishY += (this.fishTargetY - this.fishY) * moveSpeed;
    this.fishY = Math.max(0, Math.min(maxY, this.fishY));
  }

  renderUI(isInsideBar) {
    const greenBarEl = document.getElementById('minigame-green-bar');
    if (greenBarEl) {
      greenBarEl.style.bottom = `${this.barY}px`;
      if (isInsideBar) {
        greenBarEl.style.boxShadow = '0 0 20px #00ff66';
      } else {
        greenBarEl.style.boxShadow = '0 0 10px #ff0055';
      }
    }

    const fishIconEl = document.getElementById('minigame-fish-icon');
    if (fishIconEl) {
      fishIconEl.style.bottom = `${this.fishY}px`;
    }

    const progressFillEl = document.getElementById('catch-progress-fill');
    if (progressFillEl) {
      progressFillEl.style.height = `${this.progress}%`;
      if (this.progress > 60) {
        progressFillEl.style.background = 'linear-gradient(0deg, #00ff66, #80ff00)';
      } else if (this.progress < 30) {
        progressFillEl.style.background = 'linear-gradient(0deg, #ff0055, #ffaa00)';
      }
    }
  }

  endMinigame(success) {
    this.active = false;

    // Cleanup listeners
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('touchstart', this.handleMouseDown);
    window.removeEventListener('touchend', this.handleMouseUp);

    const container = document.getElementById('fishing-minigame-container');
    if (container) {
      container.style.display = 'none';
    }

    if (success) {
      if (window.soundEngine) window.soundEngine.playCatch();
      if (window.particleEngine) {
        window.particleEngine.spawnSparkles(window.innerWidth / 2, window.innerHeight / 2, 40);
      }
    } else {
      if (window.soundEngine) window.soundEngine.playEscape();
    }

    if (this.onCompleteCallback) {
      this.onCompleteCallback(success, this.targetFish);
    }
  }
}

window.fishingMinigame = new FishingMinigameEngine();
