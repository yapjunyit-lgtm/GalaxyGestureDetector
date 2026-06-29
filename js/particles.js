/**
 * Galaxy Particle System — Starry Night
 * ~2000 particles that drift ambiently and morph into digit shapes.
 */

class Particle {
  constructor(canvasWidth, canvasHeight) {
    const cx = canvasWidth / 2;
    const cy = canvasHeight / 2;

    // Home position — orbital center in galaxy mode
    // Biased toward center for a soft galactic core feel
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * Math.max(canvasWidth, canvasHeight) * 0.7;
    this.homeX = cx + Math.cos(angle) * radius * (0.3 + Math.random() * 0.7);
    this.homeY = cy + Math.sin(angle) * radius * (0.3 + Math.random() * 0.7);

    // Clamp to canvas
    this.homeX = Math.max(0, Math.min(canvasWidth, this.homeX));
    this.homeY = Math.max(0, Math.min(canvasHeight, this.homeY));

    // Current position
    this.x = this.homeX;
    this.y = this.homeY;

    // Target position (either digit mask point or orbiting galaxy position)
    this.targetX = this.homeX;
    this.targetY = this.homeY;

    // Velocity for organic drift
    this.vx = (Math.random() - 0.5) * 0.5;
    this.vy = (Math.random() - 0.5) * 0.5;

    // Size: most are small (0.5–2.5px), ~5% are bright stars (2–4px)
    const isBrightStar = Math.random() < 0.05;
    this.size = isBrightStar
      ? 2.0 + Math.random() * 2.0
      : 0.5 + Math.random() * 2.0;
    this.isBrightStar = isBrightStar;

    // Color: white to warm-white
    this.r = 255;
    this.g = 240 + Math.floor(Math.random() * 15);
    this.b = 210 + Math.floor(Math.random() * 45);

    // Twinkle
    this.twinklePhase = Math.random() * Math.PI * 2;
    this.twinkleSpeed = isBrightStar
      ? 0.3 + Math.random() * 0.7
      : 0.8 + Math.random() * 2.5;

    // Morph speed — per-second rate (higher = faster transition)
    this.morphSpeed = 1.5 + Math.random() * 2.5;

    // ---- Galaxy drift parameters ----
    // Each particle orbits its home with a unique elliptical path
    this.orbitSpeed = 0.05 + Math.random() * 0.25;     // radians per second
    this.orbitPhase = Math.random() * Math.PI * 2;
    this.orbitRadiusX = 25 + Math.random() * 120;       // horizontal orbit amplitude
    this.orbitRadiusY = 15 + Math.random() * 80;        // vertical (flatter ellipses)

    // Secondary wobble on top of the orbit (adds organic irregularity)
    this.wobbleAmp = 5 + Math.random() * 30;
    this.wobbleSpeed = 0.2 + Math.random() * 0.6;
    this.wobblePhase = Math.random() * Math.PI * 2;
    this.wobbleDir = Math.random() * Math.PI * 2;

    // Slow drift of the orbital center itself (stars migrate over time)
    this.centerDriftAmp = 20 + Math.random() * 60;
    this.centerDriftSpeed = 0.03 + Math.random() * 0.1;
    this.centerDriftPhaseX = Math.random() * Math.PI * 2;
    this.centerDriftPhaseY = Math.random() * Math.PI * 2;

    // Random perturbation forces
    this.brownianAmp = 5 + Math.random() * 25;
    this.brownianSpeed = 0.5 + Math.random() * 2.0;
    this.brownianPhase = Math.random() * Math.PI * 2;

    // Opacity
    this.baseOpacity = 0.4 + Math.random() * 0.6;

    // Mode: 'galaxy' (orbiting) or 'morph' (locked to digit mask target)
    this.mode = 'galaxy';
  }

  /**
   * Set morph target to a specific point (digit mask pixel).
   */
  setTarget(tx, ty) {
    this.targetX = tx;
    this.targetY = ty;
    this.mode = 'morph';
  }

  /**
   * Reset to galaxy drift mode — target will be computed dynamically.
   */
  resetToGalaxy() {
    this.mode = 'galaxy';
    // Randomize orbit params for variety on re-entry
    this.orbitPhase = Math.random() * Math.PI * 2;
    this.orbitSpeed = 0.05 + Math.random() * 0.25;
  }

  /**
   * Compute the dynamic galaxy target (orbiting around home + wobble + center drift).
   */
  _computeGalaxyTarget(time) {
    // Primary elliptical orbit around home
    const orbitAngle = time * this.orbitSpeed + this.orbitPhase;
    const homeDriftX = Math.sin(time * this.centerDriftSpeed + this.centerDriftPhaseX) * this.centerDriftAmp;
    const homeDriftY = Math.cos(time * this.centerDriftSpeed + this.centerDriftPhaseY) * this.centerDriftAmp;

    const orbitX = this.homeX + homeDriftX + Math.cos(orbitAngle) * this.orbitRadiusX;
    const orbitY = this.homeY + homeDriftY + Math.sin(orbitAngle) * this.orbitRadiusY;

    // Secondary wobble perpendicular to orbit direction
    const wobbleAngle = time * this.wobbleSpeed + this.wobblePhase;
    const wobbleX = Math.cos(this.wobbleDir) * Math.sin(wobbleAngle) * this.wobbleAmp;
    const wobbleY = Math.sin(this.wobbleDir) * Math.sin(wobbleAngle) * this.wobbleAmp;

    return { x: orbitX + wobbleX, y: orbitY + wobbleY };
  }

  /**
   * Update particle position and state.
   * @param {number} time - Elapsed time in seconds
   * @param {number} dt   - Delta time in seconds
   */
  update(time, dt) {
    // In galaxy mode, compute an ever-moving target each frame
    if (this.mode === 'galaxy') {
      const tgt = this._computeGalaxyTarget(time);
      this.targetX = tgt.x;
      this.targetY = tgt.y;
      // Use a slower lerp in galaxy mode for smooth flowing motion
      const galaxyFactor = 1 - Math.exp(-0.8 * dt);
      this.x += (this.targetX - this.x) * galaxyFactor;
      this.y += (this.targetY - this.y) * galaxyFactor;
    } else {
      // Morph mode: lerp toward static digit-mask target
      const factor = 1 - Math.exp(-this.morphSpeed * dt);
      this.x += (this.targetX - this.x) * factor;
      this.y += (this.targetY - this.y) * factor;
    }

    // Brownian perturbation — tiny random-like forces for organic micro-motion
    const bx = Math.sin(time * this.brownianSpeed + this.brownianPhase) * this.brownianAmp;
    const by = Math.cos(time * (this.brownianSpeed * 1.3) + this.brownianPhase) * this.brownianAmp;
    this.x += bx * dt;
    this.y += by * dt;

    // Calculate current opacity with twinkle
    const twinkle = Math.sin(time * this.twinkleSpeed + this.twinklePhase) * 0.5 + 0.5;
    this.currentOpacity = this.baseOpacity * (0.4 + twinkle * 0.6);
  }

  /**
   * Draw this particle on the canvas.
   */
  draw(ctx) {
    ctx.globalAlpha = this.currentOpacity;
    ctx.fillStyle = `rgb(${this.r},${this.g},${this.b})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

class GalaxySystem {
  /**
   * @param {number} width  - Canvas width
   * @param {number} height - Canvas height
   * @param {number} count  - Number of particles
   */
  constructor(width, height, count = 2000) {
    this.width = width;
    this.height = height;
    this.particles = [];

    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(width, height));
    }
  }

  /**
   * Assign morph targets from a list of mask points.
   * Each particle gets a random point from the mask.
   */
  setMorphTargets(maskPoints) {
    if (!maskPoints || maskPoints.length === 0) return;

    for (const p of this.particles) {
      const pt = maskPoints[Math.floor(Math.random() * maskPoints.length)];
      p.setTarget(pt.x, pt.y);
      p.morphSpeed = 1.5 + Math.random() * 2.5;
    }
  }

  /**
   * Reset all particles back to galaxy drift mode.
   */
  resetToGalaxy() {
    for (const p of this.particles) {
      p.resetToGalaxy();
      p.morphSpeed = 1.5 + Math.random() * 2.5;
    }
  }

  /**
   * Update all particles.
   */
  update(time, dt) {
    for (const p of this.particles) {
      p.update(time, dt);
    }
  }

  /**
   * Draw all particles on the canvas.
   */
  draw(ctx) {
    for (const p of this.particles) {
      p.draw(ctx);
    }
    ctx.globalAlpha = 1.0;
  }

  /**
   * Handle canvas resize — re-home particles.
   */
  resize(width, height) {
    const scaleX = width / this.width;
    const scaleY = height / this.height;
    this.width = width;
    this.height = height;

    for (const p of this.particles) {
      p.homeX *= scaleX;
      p.homeY *= scaleY;
      p.x *= scaleX;
      p.y *= scaleY;
      p.targetX *= scaleX;
      p.targetY *= scaleY;
      p.orbitRadiusX *= scaleX;
      p.orbitRadiusY *= scaleY;
      p.centerDriftAmp *= Math.max(scaleX, scaleY);
      p.brownianAmp *= Math.max(scaleX, scaleY);
    }
  }
}
