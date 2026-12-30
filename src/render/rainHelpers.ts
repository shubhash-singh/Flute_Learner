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
