/* High Performance Canvas Particle Engine */
class ParticleEngine {
  constructor() {
    this.particles = [];
  }

  spawnSplash(x, y, color = '#00f3ff') {
    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI / 180) * (200 + Math.random() * 140);
      const speed = 2 + Math.random() * 5;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 3.5,
        color: color,
        alpha: 1,
        life: 1,
        decay: 0.02 + Math.random() * 0.03,
        gravity: 0.15
      });
    }
  }

  spawnBubbles(x, y, count = 5) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + Math.random() * 10,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.5 - Math.random() * 1.5,
        radius: 1.5 + Math.random() * 2.5,
        color: 'rgba(255, 255, 255, 0.7)',
        alpha: 0.8,
        life: 1,
        decay: 0.015,
        isBubble: true
      });
    }
  }

  spawnSparkles(x, y, count = 25) {
    const colors = ['#00f3ff', '#ff007f', '#00ff66', '#ffaa00', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 4;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life: 1,
        decay: 0.015 + Math.random() * 0.02,
        gravity: 0.05
      });
    }
  }

  updateAndDraw(ctx) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.gravity) p.vy += p.gravity;
      p.life -= p.decay;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;

      if (p.isBubble) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }
}

window.particleEngine = new ParticleEngine();
