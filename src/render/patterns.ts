import type { SwaraQuality } from '../music/types';

/**
 * Cached offscreen CanvasPatterns so komal/tivra tiles differ by texture
 * (not just shade of orange) with zero per-frame allocations.
 */
export class PatternCache {
  private cache = new Map<string, CanvasPattern | null>();

  getPattern(
    ctx: CanvasRenderingContext2D,
    quality: SwaraQuality,
    baseColor: string
  ): CanvasPattern | null {
    if (quality === 'shuddh') return null;
    const key = `${quality}:${baseColor}`;
    if (this.cache.has(key)) return this.cache.get(key) ?? null;

    const size = 12;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return null;

    if (quality === 'komal') {
      // Crisp white diagonal hatch stripes for komal (flat) swaras.
      octx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      octx.lineWidth = 2.2;
      octx.beginPath();
      octx.moveTo(-2, size + 2);
      octx.lineTo(size + 2, -2);
      octx.moveTo(-2, 2);
      octx.lineTo(2, -2);
      octx.moveTo(size - 2, size + 2);
      octx.lineTo(size + 2, size - 2);
      octx.stroke();
    } else if (quality === 'tivra') {
      // Warm white diamond/dot pattern for tivra Ma.
      octx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      octx.beginPath();
      octx.moveTo(size / 2, 1.5);
      octx.lineTo(size / 2 + 2.2, 4);
      octx.lineTo(size / 2, 6.5);
      octx.lineTo(size / 2 - 2.2, 4);
      octx.closePath();
      octx.fill();
      octx.fillRect(0.5, 9, 2, 2);
      octx.fillRect(size - 2.5, 9, 2, 2);
    }

    const pattern = ctx.createPattern(off, 'repeat');
    this.cache.set(key, pattern);
    return pattern;
  }
}
