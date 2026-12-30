import { getSwaraMeta } from '../music/swaras';
import type { NoteEvent } from '../music/types';

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawActiveLaneBeam(
  ctx: CanvasRenderingContext2D,
  lx: number,
  laneW: number,
  hitLineY: number,
  color: string
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(0, hitLineY, 0, Math.max(0, hitLineY - 220));
  grad.addColorStop(0, 'rgba(234, 88, 12, 0.18)');
  grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.06)');
  grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(lx, 0, laneW, hitLineY);

  // Subtle colored bottom accent bar just above the hit line.
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(lx + 2, hitLineY - 4, Math.max(4, laneW - 4), 4);
  ctx.restore();
}

export function drawMelodyGuide(
  ctx: CanvasRenderingContext2D,
  visible: NoteEvent[],
  laneBySwaraId: Map<string, number>,
  sidePad: number,
  laneW: number,
  hitLineY: number,
  beat: number,
  beatPx: number
): void {
  if (visible.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(194, 65, 12, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();

  let started = false;
  for (const n of visible) {
    if (!n.swaraId) continue;
    const laneIdx = laneBySwaraId.get(n.swaraId);
    if (laneIdx === undefined) continue;
    // Only connect upcoming or currently sounding notes.
    if (n.startBeat + n.durationBeats < beat - 0.1) continue;
    const cx = sidePad + laneIdx * laneW + laneW / 2;
    const cy = Math.min(hitLineY, hitLineY - (n.startBeat - beat) * beatPx - 6);
    if (!started) {
      ctx.moveTo(cx, cy);
      started = true;
    } else {
      ctx.lineTo(cx, cy);
    }
  }
  if (started) ctx.stroke();
  ctx.restore();
}

export function drawHitRipple(
  ctx: CanvasRenderingContext2D,
  cx: number,
  hitLineY: number,
  laneW: number,
  ageBeats: number,
  color: string
): void {
  const windowBeats = 0.42;
  if (ageBeats < 0 || ageBeats > windowBeats) return;
  const t = ageBeats / windowBeats;
  const ease = 1 - Math.pow(1 - t, 3);
  const radiusX = Math.max(10, laneW * 0.34) + ease * Math.min(26, laneW * 0.45);
  const radiusY = 4 + ease * 10;

  ctx.save();
  ctx.globalAlpha = (1 - t) * 0.72;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2 * (1 - t * 0.5);
  ctx.beginPath();
  ctx.ellipse(cx, hitLineY, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Bright center spark at impact.
  if (t < 0.45) {
    ctx.globalAlpha = (1 - t / 0.45) * 0.65;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, hitLineY, Math.max(6, laneW * 0.25), 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawTileGloss(
  ctx: CanvasRenderingContext2D,
  lx: number,
  tileTop: number,
  tileW: number,
  tileH: number
): void {
  if (tileH < 12) return;
  ctx.save();
  const gloss = ctx.createLinearGradient(0, tileTop, 0, tileTop + Math.min(tileH, 18));
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  roundRect(ctx, lx + 1, tileTop + 1, Math.max(4, tileW - 2), Math.min(tileH - 2, 16), 5);
  ctx.fill();
  ctx.restore();
}

export function drawTileLabel(
  ctx: CanvasRenderingContext2D,
  note: NoteEvent,
  cx: number,
  cy: number,
  tileW: number,
  tileH: number,
  devanagari: boolean
): void {
  if (!note.swara || note.octave === undefined || tileH < 18) return;
  const meta = getSwaraMeta(note.swara);
  const label = devanagari ? meta.devanagari : meta.baseName;
  const ink = meta.textColor;
  const fontSize = Math.max(11, Math.min(18, Math.floor(Math.min(tileW * 0.48, tileH * 0.56))));

  ctx.save();
  ctx.font = `700 ${fontSize}px ${devanagari ? '"Noto Sans Devanagari", ' : ''}Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.fillText(label, cx, cy);

  if (!devanagari) {
    if (meta.quality === 'komal') {
      const tw = ctx.measureText(label).width;
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.4, fontSize * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2, cy + fontSize * 0.46);
      ctx.lineTo(cx + tw / 2, cy + fontSize * 0.46);
      ctx.stroke();
    } else if (meta.quality === 'tivra') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.4, fontSize * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx, cy - fontSize * 0.48);
      ctx.lineTo(cx, cy - fontSize * 0.78);
      ctx.stroke();
    }
  }

  if (note.octave < 0 && tileH >= 24) {
    ctx.beginPath();
    ctx.arc(cx, cy + fontSize * 0.68, Math.max(1.6, fontSize * 0.12), 0, Math.PI * 2);
    ctx.fill();
  } else if (note.octave > 0 && tileH >= 24) {
    ctx.beginPath();
    ctx.arc(
      cx,
      cy - fontSize * (meta.quality === 'tivra' && !devanagari ? 0.92 : 0.66),
      Math.max(1.6, fontSize * 0.12),
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.restore();
}
