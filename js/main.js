/**
 * Main Orchestrator
 * Ties together the galaxy particle system, hand tracking, and number morphing.
 */

(function () {
  'use strict';

  // ---- DOM Elements ----
  const mainCanvas = document.getElementById('particle-canvas');
  const mainCtx = mainCanvas.getContext('2d');
  const debugCanvas = document.getElementById('debug-canvas');
  const videoEl = document.getElementById('webcam');
  const numberDisplay = document.getElementById('number-display');

  // ---- State ----
  let galaxySystem = null;
  let numberMask = null;
  let prevCount = -1;
  let startTime = performance.now();
  let prevTimestamp = 0;

  // ---- Sequence Detection (4→3→2→1 Easter egg) ----
  const LOVE_SEQUENCE = [4, 3, 2, 1];
  let sequenceIndex = 0;
  let loveActive = false;

  // ---- Love Popup ----
  let lovePopup = null;
  let loveTimer = null;

  function createLovePopup() {
    if (lovePopup) return;

    lovePopup = document.createElement('div');
    lovePopup.id = 'love-popup';

    const text = document.createElement('div');
    text.className = 'love-text';
    text.textContent = 'I LOVE U ❤️';
    lovePopup.appendChild(text);

    document.body.appendChild(lovePopup);
  }

  function spawnHearts() {
    const heartEmojis = ['❤️', '💕', '💖', '💗', '💝', '💘', '✨', '💫', '🌸', '🩷'];
    const count = 50;

    for (let i = 0; i < count; i++) {
      const heart = document.createElement('span');
      heart.className = 'heart-particle';
      heart.textContent = heartEmojis[Math.floor(Math.random() * heartEmojis.length)];
      heart.style.left = Math.random() * 100 + '%';
      heart.style.bottom = -(Math.random() * 40) + 'px';
      heart.style.fontSize = (18 + Math.random() * 36) + 'px';
      heart.style.setProperty('--drift', (Math.random() - 0.5) * 150 + 'px');
      heart.style.setProperty('--drift-end', (Math.random() - 0.5) * 200 + 'px');
      heart.style.setProperty('--spin', (Math.random() - 0.5) * 720 + 'deg');
      heart.style.animationDelay = Math.random() * 1.5 + 's';
      heart.style.animationDuration = (3.5 + Math.random() * 2) + 's';

      document.body.appendChild(heart);

      // Auto-remove after animation
      const delay = parseFloat(heart.style.animationDelay);
      const dur = parseFloat(heart.style.animationDuration);
      setTimeout(() => heart.remove(), (delay + dur) * 1000 + 200);
    }
  }

  function triggerLoveEffect() {
    if (loveActive) return;
    loveActive = true;

    console.log('[Main] 💖 4→3→2→1 sequence detected! Showing love effect...');

    // Create and show popup
    createLovePopup();
    // Force reflow so transition works
    lovePopup.offsetHeight;
    lovePopup.classList.add('active');

    // Spawn floating hearts
    spawnHearts();

    // Auto-dismiss after 5 seconds
    loveTimer = setTimeout(dismissLoveEffect, 5000);
  }

  function dismissLoveEffect() {
    if (!loveActive) return;

    if (lovePopup) {
      lovePopup.classList.remove('active');
    }

    // Cleanup timer
    if (loveTimer) {
      clearTimeout(loveTimer);
      loveTimer = null;
    }

    loveActive = false;
    console.log('[Main] Love effect dismissed');
  }

  function checkSequence(count) {
    // Ignore during love effect or when no hand
    if (loveActive || count === 0) return;

    if (count === LOVE_SEQUENCE[sequenceIndex]) {
      sequenceIndex++;
      console.log(`[Main] Sequence ${sequenceIndex}/${LOVE_SEQUENCE.length}: got ${count}`);

      if (sequenceIndex >= LOVE_SEQUENCE.length) {
        // Full sequence matched!
        sequenceIndex = 0;
        triggerLoveEffect();
      }
    } else {
      // Wrong finger — reset and start over
      if (sequenceIndex > 0) {
        console.log(`[Main] Sequence broken: expected ${LOVE_SEQUENCE[sequenceIndex]}, got ${count} — reset`);
      }
      sequenceIndex = 0;
    }
  }

  // ---- Resize Handler ----
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Main canvas
    mainCanvas.width = w * dpr;
    mainCanvas.height = h * dpr;
    mainCanvas.style.width = w + 'px';
    mainCanvas.style.height = h + 'px';
    mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Debug canvas
    debugCanvas.width = 200 * dpr;
    debugCanvas.height = 150 * dpr;
    debugCanvas.style.width = '200px';
    debugCanvas.style.height = '150px';
    const debugCtx = debugCanvas.getContext('2d');
    debugCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Resize galaxy system
    if (galaxySystem) {
      galaxySystem.resize(w, h);
    }
  }

  // ---- Background Gradient ----
  function drawBackground(ctx, w, h, loveActive) {
    const gradient = ctx.createRadialGradient(
      w / 2, h / 2, 0,
      w / 2, h / 2, Math.max(w, h) * 0.7
    );

    if (loveActive) {
      // Warm pinkish glow during love effect
      gradient.addColorStop(0, '#1a0f14');
      gradient.addColorStop(0.5, '#120a10');
      gradient.addColorStop(1, '#080510');
    } else {
      // Standard starry night
      gradient.addColorStop(0, '#0f0f1e');
      gradient.addColorStop(0.5, '#0a0a16');
      gradient.addColorStop(1, '#050510');
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }

  // ---- Update Number Display ----
  function updateNumberDisplay(count, detected) {
    if (loveActive) {
      numberDisplay.style.opacity = '0';
      return;
    }
    if (detected && count >= 1 && count <= 5) {
      numberDisplay.textContent = count;
      numberDisplay.style.opacity = '0.06';
    } else {
      numberDisplay.style.opacity = '0';
    }
  }

  // ---- Animation Loop ----
  function animate(timestamp) {
    requestAnimationFrame(animate);

    // Delta time in seconds (capped to avoid jumps on tab switch)
    const dt = prevTimestamp
      ? Math.min(0.1, (timestamp - prevTimestamp) / 1000)
      : 1 / 60;
    prevTimestamp = timestamp;

    const time = (timestamp - startTime) / 1000;

    // Get latest hand tracking result
    const handResult = HandTracking.getResult();
    const detected = handResult.detected;
    const count = handResult.count;

    // Detect finger count change
    if (count !== prevCount) {
      prevCount = count;

      // Check for Easter egg sequence first
      checkSequence(count);

      if (loveActive) {
        // Don't morph during love effect — keep galaxy flowing
        galaxySystem.resetToGalaxy();
      } else if (detected && count >= 1 && count <= 5) {
        const maskPoints = numberMask.getMaskPoints(
          count,
          window.innerWidth,
          window.innerHeight
        );
        galaxySystem.setMorphTargets(maskPoints);
        console.log(`[Main] Morphing to digit: ${count} (${maskPoints.length} mask points)`);
      } else {
        galaxySystem.resetToGalaxy();
        console.log('[Main] Returning to galaxy drift');
      }
    }

    // Update particles
    galaxySystem.update(time, dt);

    // Draw background (pink during love effect) then particles
    drawBackground(mainCtx, window.innerWidth, window.innerHeight, loveActive);
    galaxySystem.draw(mainCtx);

    // Update number display
    updateNumberDisplay(count, detected);
  }

  // ---- Initialize ----
  async function init() {
    resize();
    window.addEventListener('resize', resize);

    // Create galaxy system with ~2000 particles
    galaxySystem = new GalaxySystem(window.innerWidth, window.innerHeight, 2000);

    // Pre-compute number masks for digits 0-5
    numberMask = new NumberMask();
    for (let d = 0; d <= 5; d++) {
      numberMask.generateMask(d);
    }
    console.log('[Main] Number masks pre-computed for digits 0-5');

    // Create love popup DOM (hidden until triggered)
    createLovePopup();

    // Initialize hand tracking
    try {
      await HandTracking.init(videoEl, debugCanvas);
      console.log('[Main] Hand tracking initialized');
    } catch (err) {
      console.warn('[Main] Hand tracking failed to start:', err.message);
      console.warn('[Main] Running in particle-only mode (no webcam available)');
    }

    // Start animation loop
    requestAnimationFrame(animate);
  }

  init().catch(console.error);
})();
