/**
 * Hand Tracking — MediaPipe Hands integration
 * Tracks hand landmarks, counts raised fingers, draws debug overlay.
 */

const HandTracking = (() => {
  // Public state — read by main.js each frame
  let latestResult = {
    detected: false,
    count: 0,
    landmarks: null,
    handedness: null,
  };

  // MediaPipe instances
  let hands = null;
  let debugCtx = null;
  let debugCanvas = null;

  // MediaPipe landmark indices
  const LANDMARKS = {
    WRIST: 0,
    THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
    INDEX_MCP: 5, INDEX_PIP: 6, INDEX_DIP: 7, INDEX_TIP: 8,
    MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_DIP: 11, MIDDLE_TIP: 12,
    RING_MCP: 13, RING_PIP: 14, RING_DIP: 15, RING_TIP: 16,
    PINKY_MCP: 17, PINKY_PIP: 18, PINKY_DIP: 19, PINKY_TIP: 20,
  };

  // Connections for drawing hand skeleton
  const CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],        // Thumb
    [0, 5], [5, 6], [6, 7], [7, 8],          // Index
    [0, 9], [9, 10], [10, 11], [11, 12],     // Middle (via wrist for visual)
    [5, 9], [9, 13], [13, 17],                // Palm base
    [13, 14], [14, 15], [15, 16],             // Ring
    [17, 18], [18, 19], [19, 20],             // Pinky
  ];

  /**
   * Count raised fingers from landmarks.
   * Works for both hands by checking handedness for thumb logic.
   */
  function countFingers(landmarks, handedness) {
    if (!landmarks || landmarks.length < 21) return 0;

    const isRightHand = handedness === 'Right';
    let count = 0;

    // Index finger: TIP y < PIP y (tip is above PIP in image coords)
    if (landmarks[LANDMARKS.INDEX_TIP].y < landmarks[LANDMARKS.INDEX_PIP].y) count++;

    // Middle finger
    if (landmarks[LANDMARKS.MIDDLE_TIP].y < landmarks[LANDMARKS.MIDDLE_PIP].y) count++;

    // Ring finger
    if (landmarks[LANDMARKS.RING_TIP].y < landmarks[LANDMARKS.RING_PIP].y) count++;

    // Pinky
    if (landmarks[LANDMARKS.PINKY_TIP].y < landmarks[LANDMARKS.PINKY_PIP].y) count++;

    // Thumb: use x-axis comparison
    // For right hand: thumb tip x < thumb IP x (thumb points left/inward when raised)
    // For left hand:  thumb tip x > thumb IP x (thumb points right/inward when raised)
    if (isRightHand) {
      if (landmarks[LANDMARKS.THUMB_TIP].x < landmarks[LANDMARKS.THUMB_IP].x) count++;
    } else {
      if (landmarks[LANDMARKS.THUMB_TIP].x > landmarks[LANDMARKS.THUMB_IP].x) count++;
    }

    return count;
  }

  /**
   * Draw the hand skeleton on the debug canvas.
   */
  function drawDebug(landmarks) {
    if (!debugCtx || !landmarks) return;

    const ctx = debugCtx;
    const w = debugCanvas.width;
    const h = debugCanvas.height;

    // Clear with dark background
    ctx.fillStyle = 'rgba(10, 10, 18, 0.85)';
    ctx.fillRect(0, 0, w, h);

    // Find bounding box of landmarks to scale them to fit
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const lm of landmarks) {
      if (lm.x < minX) minX = lm.x;
      if (lm.y < minY) minY = lm.y;
      if (lm.x > maxX) maxX = lm.x;
      if (lm.y > maxY) maxY = lm.y;
    }

    const lmW = maxX - minX || 1;
    const lmH = maxY - minY || 1;
    const padding = 0.15;
    const scaleX = (w * (1 - padding * 2)) / lmW;
    const scaleY = (h * (1 - padding * 2)) / lmH;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (w - lmW * scale) / 2 - minX * scale;
    const offsetY = (h - lmH * scale) / 2 - minY * scale;

    // Draw connections
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const [a, b] of CONNECTIONS) {
      ctx.moveTo(landmarks[a].x * scale + offsetX, landmarks[a].y * scale + offsetY);
      ctx.lineTo(landmarks[b].x * scale + offsetX, landmarks[b].y * scale + offsetY);
    }
    ctx.stroke();

    // Draw landmarks
    for (let i = 0; i < landmarks.length; i++) {
      const x = landmarks[i].x * scale + offsetX;
      const y = landmarks[i].y * scale + offsetY;

      // Fingertips in bright color
      const isTip = [4, 8, 12, 16, 20].includes(i);
      ctx.fillStyle = isTip ? 'rgba(255, 200, 100, 0.9)' : 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(x, y, isTip ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Initialize MediaPipe Hands and start webcam.
   * @param {HTMLVideoElement} videoEl
   * @param {HTMLCanvasElement} debugCanvasEl
   * @returns {Promise<void>}
   */
  async function init(videoEl, debugCanvasEl) {
    debugCanvas = debugCanvasEl;
    debugCtx = debugCanvasEl.getContext('2d');

    // Initialize MediaPipe Hands
    hands = new Hands({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
      },
    });

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
    });

    // Process results callback
    hands.onResults((results) => {
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        const handedness = results.multiHandedness?.[0]?.label || 'Right';
        const count = countFingers(landmarks, handedness);

        latestResult = {
          detected: true,
          count: count,
          landmarks: landmarks,
          handedness: handedness,
        };

        // Draw debug overlay
        drawDebug(landmarks);
      } else {
        latestResult = {
          detected: false,
          count: 0,
          landmarks: null,
          handedness: null,
        };

        // Clear debug canvas
        if (debugCtx) {
          debugCtx.fillStyle = 'rgba(10, 10, 18, 0.85)';
          debugCtx.fillRect(0, 0, debugCanvas.width, debugCanvas.height);
        }
      }
    });

    // Start camera
    const camera = new Camera(videoEl, {
      onFrame: async () => {
        await hands.send({ image: videoEl });
      },
      width: 640,
      height: 480,
    });

    await camera.start();
    console.log('[HandTracking] Camera started');
  }

  /**
   * Get the latest hand tracking result (non-blocking).
   * @returns {{ detected: boolean, count: number, landmarks: Array|null, handedness: string|null }}
   */
  function getResult() {
    return latestResult;
  }

  return { init, getResult };
})();
