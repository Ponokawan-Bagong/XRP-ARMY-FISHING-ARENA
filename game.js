/* Top-Down 2D Side-View & Game Loop Controller */
class GameController {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.width = 1280;
    this.height = 720;

    // Session State
    this.gameRunning = false;
    this.sessionTimer = 13 * 60; // 13 minutes in seconds
    this.timerInterval = null;

    // Fish Spawner System (Initial 6 fish, 4 fish every 4s, Max 13 fish in pool)
    this.maxPoolFish = 13;
    this.poolFishList = [];

    // Local Player Cast & Reel State
    this.localPlayerState = 'IDLE'; // 'IDLE', 'CASTING', 'WAITING_BITE', 'MINIGAME'
    this.bobberPos = { x: 0, y: 0 };
    this.targetFishForHook = null;
    this.biteTimer = null;

    // Top-Down Central Pool Bounds
    this.poolCenter = { x: 640, y: 360 };
    this.poolRadiusX = 360;
    this.poolRadiusY = 220;

    // 4 Player Seating Positions surrounding 4 sides of the pool
    this.playerSpots = [];
  }

  init() {
    this.canvas = document.getElementById('game-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    // Mouse aim / cast listener
    this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
    this.canvas.addEventListener('mousemove', (e) => this.handleCanvasMouseMove(e));

    // Initial pool population (6 fish)
    this.spawnPoolFish(6);

    // Start 60 FPS Render Loop
    requestAnimationFrame(() => this.loop());
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height;
    this.width = rect.width;
    this.height = rect.height;

    this.poolCenter = { x: this.width / 2, y: this.height / 2 };
    this.poolRadiusX = Math.floor(this.width * 0.32);
    this.poolRadiusY = Math.floor(this.height * 0.30);

    // Set 4 Player Spots on 4 different sides of the central pool
    this.playerSpots = [
      // P1: Bottom Side (You) - Facing UP
      { x: this.poolCenter.x, y: this.poolCenter.y + this.poolRadiusY + 50, dirX: 0, dirY: -1, color: '#00f3ff', side: 'BOTTOM' },
      // P2: Top Side - Facing DOWN
      { x: this.poolCenter.x, y: this.poolCenter.y - this.poolRadiusY - 50, dirX: 0, dirY: 1, color: '#ff007f', side: 'TOP' },
      // P3: Left Side - Facing RIGHT
      { x: this.poolCenter.x - this.poolRadiusX - 50, y: this.poolCenter.y, dirX: 1, dirY: 0, color: '#00ff66', side: 'LEFT' },
      // P4: Right Side - Facing LEFT
      { x: this.poolCenter.x + this.poolRadiusX + 50, y: this.poolCenter.y, dirX: -1, dirY: 0, color: '#ffaa00', side: 'RIGHT' }
    ];
  }

  startMatch(durationMinutes = 13) {
    this.gameRunning = true;
    this.sessionTimer = durationMinutes * 60;
    window.networkManager.fillWithAIBots();

    // Spawn initial 6 fish for match start
    this.poolFishList = [];
    this.spawnPoolFish(6);

    // Start Countdown Timer & Spawner Loop
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      if (this.sessionTimer > 0) {
        this.sessionTimer--;
        this.updateTimerUI();

        // Spawn 4 fish every 4 seconds (up to max 13 fish)
        if (this.sessionTimer % 4 === 0) {
          this.spawnPoolFish(4);
        }

        // Trigger AI Bot periodic catches
        if (this.sessionTimer % 6 === 0) {
          this.simulateAIBotActivity();
        }
      } else {
        this.endMatch();
      }
    }, 1000);

    this.showToast("🎣 Match Started! Cast your line into the pool!");
  }

  resetToLobby(showLobbyModal = true) {
    this.gameRunning = false;
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (this.biteTimer) clearTimeout(this.biteTimer);

    this.localPlayerState = 'IDLE';
    this.sessionTimer = 13 * 60;
    this.updateTimerUI();

    // Reset scores & weights for all 4 players
    window.networkManager.players.forEach(p => {
      p.weight = 0;
      p.count = 0;
      p.inventory = [];
    });
    window.networkManager.broadcastState();

    // Hide victory modal
    const victoryModal = document.getElementById('victory-modal');
    if (victoryModal) victoryModal.classList.add('hidden');

    // Hide fishing minigame container if active
    const minigameContainer = document.getElementById('fishing-minigame-container');
    if (minigameContainer) minigameContainer.style.display = 'none';

    // Respawn initial 6 pool fish
    this.poolFishList = [];
    this.spawnPoolFish(6);

    // Show lobby modal if requested
    if (showLobbyModal) {
      const lobbyModal = document.getElementById('lobby-modal');
      if (lobbyModal) lobbyModal.classList.remove('hidden');
    }

    this.showToast("Returned to Lobby! Ready for the next match!");
  }

  updateTimerUI() {
    const minutes = Math.floor(this.sessionTimer / 60);
    const seconds = this.sessionTimer % 60;
    const formatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    const timerClock = document.getElementById('timer-clock');
    if (timerClock) {
      timerClock.textContent = formatted;
      if (this.sessionTimer <= 60) {
        timerClock.style.color = '#ff0055';
      } else {
        timerClock.style.color = 'var(--cyan)';
      }
    }
  }

  spawnPoolFish(count = 1) {
    const types = [
      { name: 'Neon Guppy', category: 'small', weightRange: [1.0, 3.0], weightCategory: '1-3 kg', icon: '🐟', color: '#00f3ff' },
      { name: 'Golden Snapper', category: 'medium', weightRange: [4.0, 5.0], weightCategory: '4-5 kg', icon: '🐠', color: '#ffaa00' },
      { name: 'Legendary Kraken Trout', category: 'big', weightRange: [6.0, 8.0], weightCategory: '6-8 kg', icon: '🦑', color: '#ff007f' }
    ];

    for (let i = 0; i < count; i++) {
      if (this.poolFishList.length >= this.maxPoolFish) break;

      const rand = Math.random();
      let selectedType = types[0];
      if (rand > 0.88) {
        selectedType = types[2]; // Big 6-8 kg
      } else if (rand > 0.55) {
        selectedType = types[1]; // Medium 4-5 kg
      }

      const minW = selectedType.weightRange[0];
      const maxW = selectedType.weightRange[1];
      const weight = +(minW + Math.random() * (maxW - minW)).toFixed(1);

      // Random angle & distance inside pool radius
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * 0.75;
      const spawnX = this.poolCenter.x + Math.cos(angle) * (this.poolRadiusX * dist);
      const spawnY = this.poolCenter.y + Math.sin(angle) * (this.poolRadiusY * dist);

      this.poolFishList.push({
        id: `fish_${Date.now()}_${Math.random()}`,
        name: selectedType.name,
        category: selectedType.category,
        weight: weight,
        weightCategory: selectedType.weightCategory,
        icon: selectedType.icon,
        color: selectedType.color,
        x: spawnX,
        y: spawnY,
        angle: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.6
      });
    }
  }

  isPointInPool(x, y) {
    const dx = (x - this.poolCenter.x) / this.poolRadiusX;
    const dy = (y - this.poolCenter.y) / this.poolRadiusY;
    return (dx * dx + dy * dy) <= 0.90;
  }

  handleCanvasClick(e) {
    if (!this.gameRunning) return;

    const rect = this.canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    if (this.localPlayerState === 'IDLE') {
      // Cast line into pool water
      if (this.isPointInPool(clickX, clickY)) {
        this.localPlayerState = 'CASTING';
        this.bobberPos = { x: clickX, y: clickY };

        if (window.soundEngine) window.soundEngine.playCast();
        if (window.particleEngine) window.particleEngine.spawnSplash(clickX, clickY);

        this.localPlayerState = 'WAITING_BITE';

        // Original Bite Timer (2 to 5 seconds)
        const waitTime = 2000 + Math.random() * 3000;
        this.biteTimer = setTimeout(() => {
          if (this.localPlayerState === 'WAITING_BITE') {
            this.triggerFishBite();
          }
        }, waitTime);
      } else {
        this.showToast("Aim inside the central fishing pool to cast!");
      }
    } else if (this.localPlayerState === 'HOOK_ALERT') {
      // Clicked while '!' active -> Start smooth Stardew Valley Reel Minigame!
      clearTimeout(this.biteTimer);
      this.localPlayerState = 'MINIGAME';

      window.fishingMinigame.startMinigame(this.targetFishForHook, (success, fishData) => {
        if (success) {
          window.networkManager.updatePlayerCatch(0, fishData.weight, fishData.name);
          this.showToast(`🎉 CAUGHT! ${fishData.name} (${fishData.weight} kg)!`);
          // Remove caught fish from pool
          this.poolFishList = this.poolFishList.filter(f => f.id !== fishData.id);
        } else {
          this.showToast("💥 Line Snapped! The fish escaped!");
        }
        this.localPlayerState = 'IDLE';
      });
    }
  }

  triggerFishBite() {
    if (this.poolFishList.length === 0) {
      this.spawnPoolFish(3);
    }
    // Select a fish from pool
    this.targetFishForHook = this.poolFishList[Math.floor(Math.random() * this.poolFishList.length)];
    this.localPlayerState = 'HOOK_ALERT';

    if (window.soundEngine) window.soundEngine.playBite();
    if (window.particleEngine) {
      window.particleEngine.spawnSplash(this.bobberPos.x, this.bobberPos.y, '#ff007f');
    }

    this.showToast("❗️ FISH BITING! CLICK QUICKLY TO HOOK!");

    // Time window to click (2.5 seconds)
    this.biteTimer = setTimeout(() => {
      if (this.localPlayerState === 'HOOK_ALERT') {
        this.showToast("Fish got away! Cast again.");
        this.localPlayerState = 'IDLE';
      }
    }, 2500);
  }

  simulateAIBotActivity() {
    const botIdx = 1 + Math.floor(Math.random() * 3);
    const bot = window.networkManager.players[botIdx];
    if (bot && bot.isAI && Math.random() < 0.60) {
      const weights = [1.5, 2.3, 3.2, 4.7, 6.8];
      const names = ["Golden Snapper", "Neon Guppy", "Cyber Salmon", "Kraken Trout"];
      const w = weights[Math.floor(Math.random() * weights.length)];
      const n = names[Math.floor(Math.random() * names.length)];

      window.networkManager.updatePlayerCatch(botIdx, w, n);
    }
  }

  handleCanvasMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
  }

  loop() {
    this.update();
    this.draw();
    requestAnimationFrame(() => this.loop());
  }

  update() {
    // Update fish movement in top-down pool view
    this.poolFishList.forEach(fish => {
      fish.angle += (Math.random() - 0.5) * 0.08;
      fish.x += Math.cos(fish.angle) * fish.speed;
      fish.y += Math.sin(fish.angle) * fish.speed;

      // Keep fish inside pool ellipse
      if (!this.isPointInPool(fish.x, fish.y)) {
        fish.angle += Math.PI;
        fish.x += Math.cos(fish.angle) * 3;
        fish.y += Math.sin(fish.angle) * 3;
      }
    });

    // Update Stardew Valley minigame loop if active
    if (this.localPlayerState === 'MINIGAME') {
      window.fishingMinigame.update();
    }
  }

  draw() {
    if (!this.ctx) return;
    const ctx = this.ctx;

    // 1. Top-Down Grassy Deck & Outer Bank Background
    ctx.fillStyle = '#0f1a0e';
    ctx.fillRect(0, 0, this.width, this.height);

    // Decorative grass pattern lines
    ctx.strokeStyle = '#182b16';
    ctx.lineWidth = 2;
    for (let x = 0; x < this.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    // 2. Central Pool Shore & Outer Wooden Pier Deck Ring
    ctx.save();
    ctx.fillStyle = '#3a2312';
    ctx.beginPath();
    ctx.ellipse(this.poolCenter.x, this.poolCenter.y, this.poolRadiusX + 25, this.poolRadiusY + 25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pool Sand/Shore Ring
    ctx.fillStyle = '#c2a649';
    ctx.beginPath();
    ctx.ellipse(this.poolCenter.x, this.poolCenter.y, this.poolRadiusX + 10, this.poolRadiusY + 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Central Blue Water Pool (Top-Down View)
    const waterGrad = ctx.createRadialGradient(
      this.poolCenter.x, this.poolCenter.y, 10,
      this.poolCenter.x, this.poolCenter.y, this.poolRadiusX
    );
    waterGrad.addColorStop(0, '#00c6ff');
    waterGrad.addColorStop(0.6, '#0072ff');
    waterGrad.addColorStop(1, '#021b38');

    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(this.poolCenter.x, this.poolCenter.y, this.poolRadiusX, this.poolRadiusY, 0, 0, Math.PI * 2);
    ctx.fill();

    // Water pool glowing border
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.6)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Water Surface Ripple Circles
    const rippleTime = Date.now() * 0.0015;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const r = ((rippleTime * 30 + i * 40) % (this.poolRadiusY * 0.8));
      ctx.beginPath();
      ctx.ellipse(this.poolCenter.x, this.poolCenter.y, r * 1.6, r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Draw Top-Down Swimming Fish
    this.poolFishList.forEach(fish => {
      ctx.save();
      ctx.translate(fish.x, fish.y);
      ctx.rotate(fish.angle);

      const size = fish.category === 'big' ? 14 : (fish.category === 'medium' ? 10 : 7);

      // Shadow below fish
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(4, 4, size * 1.4, size * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fish Body
      ctx.fillStyle = fish.color;
      ctx.shadowColor = fish.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 1.5, size * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Moving Tail Fin
      const tailWiggle = Math.sin(Date.now() * 0.015) * 4;
      ctx.beginPath();
      ctx.moveTo(-size * 1.2, 0);
      ctx.lineTo(-size * 2.2, -size * 0.7 + tailWiggle);
      ctx.lineTo(-size * 2.2, size * 0.7 + tailWiggle);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    });

    // 5. Draw 4 Players Seated at 4 Different Sides of the Pool
    const players = window.networkManager.players;
    players.forEach((player, idx) => {
      const spot = this.playerSpots[idx] || this.playerSpots[0];

      ctx.save();
      ctx.fillStyle = spot.color;
      ctx.shadowColor = spot.color;
      ctx.shadowBlur = 10;

      // Player Platform Deck
      ctx.fillRect(spot.x - 24, spot.y - 24, 48, 48);

      // Player Character Circle (Top-Down view)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spot.color;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 10, 0, Math.PI * 2);
      ctx.fill();

      // Player Label Badge
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px Outfit, sans-serif';
      ctx.textAlign = 'center';
      
      let labelY = spot.y + 36;
      if (spot.side === 'BOTTOM') labelY = spot.y + 36;
      if (spot.side === 'TOP') labelY = spot.y - 28;
      if (spot.side === 'LEFT' || spot.side === 'RIGHT') labelY = spot.y - 30;

      ctx.fillText(`${player.name}`, spot.x, labelY);

      // Fishing Rod Tip extending inwards to pool center
      const rodLength = 40;
      const rodTipX = spot.x + spot.dirX * rodLength;
      const rodTipY = spot.y + spot.dirY * rodLength;

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(spot.x, spot.y);
      ctx.lineTo(rodTipX, rodTipY);
      ctx.stroke();

      // If Local Player (P1) and Line is Cast into pool
      if (idx === 0 && this.localPlayerState !== 'IDLE') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rodTipX, rodTipY);
        ctx.lineTo(this.bobberPos.x, this.bobberPos.y);
        ctx.stroke();

        // Draw Bobber in Water
        ctx.fillStyle = '#ff0055';
        ctx.beginPath();
        ctx.arc(this.bobberPos.x, this.bobberPos.y, 6, 0, Math.PI * 2);
        ctx.fill();

        // Draw '!' Bite Alert
        if (this.localPlayerState === 'HOOK_ALERT') {
          ctx.fillStyle = '#ff0055';
          ctx.font = '900 32px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText("!", this.bobberPos.x, this.bobberPos.y - 18);
        }
      }
      ctx.restore();
    });

    // 6. Aim Line for Local Player when IDLE
    if (this.localPlayerState === 'IDLE' && this.mouseX && this.mouseY) {
      const spot = this.playerSpots[0];
      const rodTipX = spot.x + spot.dirX * 40;
      const rodTipY = spot.y + spot.dirY * 40;

      ctx.strokeStyle = this.isPointInPool(this.mouseX, this.mouseY) ? 'rgba(0, 243, 255, 0.6)' : 'rgba(255, 0, 85, 0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(rodTipX, rodTipY);
      ctx.lineTo(this.mouseX, this.mouseY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 7. Update Particles
    if (window.particleEngine) {
      window.particleEngine.updateAndDraw(ctx);
    }
  }

  showToast(message) {
    const toast = document.getElementById('notification-toast');
    if (toast) {
      toast.textContent = message;
      toast.style.display = 'flex';
      setTimeout(() => {
        toast.style.display = 'none';
      }, 4000);
    }
  }

  endMatch() {
    this.gameRunning = false;
    if (this.timerInterval) clearInterval(this.timerInterval);

    // Calculate Winner
    const sorted = [...window.networkManager.players].sort((a, b) => b.weight - a.weight);
    const winner = sorted[0];

    // Trigger XRP Escrow Payout (37 XRP Winner, 3 XRP Dev Fee)
    const payout = window.xrpWallet.processWinnerPayout(winner.id, winner.name);

    // Show Victory Modal
    const victoryModal = document.getElementById('victory-modal');
    if (victoryModal) {
      document.getElementById('winner-name').textContent = winner.name;
      document.getElementById('winner-weight').textContent = `${winner.weight} kg (${winner.count} Fish)`;
      document.getElementById('winner-payout').textContent = `${payout.winnerAmount} XRP`;
      document.getElementById('dev-fee-payout').textContent = `${payout.developerFee} XRP`;
      document.getElementById('winner-tx-hash').textContent = payout.winnerTxHash;

      victoryModal.classList.remove('hidden');
    }
  }
}

window.gameController = new GameController();
