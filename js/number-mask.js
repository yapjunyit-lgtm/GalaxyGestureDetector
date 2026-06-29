/**
 * Number Mask Generator
 * Uses an offscreen canvas to render digits and extract pixel masks.
 * These masks serve as target positions for particles to fill.
 */

class NumberMask {
  constructor() {
    // Offscreen canvas for rendering digits
    this.canvas = document.createElement('canvas');
    this.canvas.width = 500;
    this.canvas.height = 700;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    // Cache for pre-computed masks
    this.maskCache = new Map();
  }

  /**
   * Generate a binary mask for a given digit.
   * Returns array of {x, y} coordinates where the digit has pixels.
   * @param {number} digit - 0 to 9
   * @returns {Array<{x: number, y: number}>}
   */
  generateMask(digit) {
    // Check cache
    if (this.maskCache.has(digit)) {
      return this.maskCache.get(digit);
    }

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Draw digit in white on transparent background
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 500px "Arial", "Helvetica", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(digit), w / 2, h / 2);

    // Extract pixel data
    const imageData = ctx.getImageData(0, 0, w, h);
    const pixels = imageData.data;
    const points = [];

    // Sample every Nth pixel for performance
    // For digit "1" we need denser sampling since it's thin
    const step = digit === 1 ? 2 : 3;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const idx = (y * w + x) * 4;
        // Alpha > 128 means the digit occupies this pixel
        if (pixels[idx + 3] > 128) {
          points.push({ x, y });
        }
      }
    }

    // Cache and return
    this.maskCache.set(digit, points);
    return points;
  }

  /**
   * Get mask points scaled and centered for a target canvas size.
   * @param {number} digit        - Digit to render
   * @param {number} canvasWidth  - Target canvas width
   * @param {number} canvasHeight - Target canvas height
   * @returns {Array<{x: number, y: number}>}
   */
  getMaskPoints(digit, canvasWidth, canvasHeight) {
    const rawPoints = this.generateMask(digit);
    if (rawPoints.length === 0) return [];

    // The digit is rendered centered in a 500x700 box
    // Scale to fit the target canvas with a reasonable size
    const maskW = this.canvas.width;   // 500
    const maskH = this.canvas.height;  // 700

    // Target digit size on screen: ~60% of the smaller canvas dimension
    const targetSize = Math.min(canvasWidth, canvasHeight) * 0.55;
    const scale = targetSize / Math.max(maskW, maskH);

    // Center on screen
    const offsetX = (canvasWidth - maskW * scale) / 2;
    const offsetY = (canvasHeight - maskH * scale) / 2;

    return rawPoints.map(pt => ({
      x: pt.x * scale + offsetX,
      y: pt.y * scale + offsetY,
    }));
  }
}
