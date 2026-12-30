import { formatSwaraPlain, getSwaraMeta } from '../music/swaras';
import { getLoopBeatBounds, getVisibleNotes } from '../music/timeline';
import type { LoopRange, TileFeedback, TimelineData } from '../music/types';
import { PatternCache } from './patterns';
import { drawTileLabel, roundRect } from './rainHelpers';

export interface RainRenderOptions {
  timeline: TimelineData;
  beat: number;
  devanagari: boolean;
  loopRange: LoopRange;
  feedbackByNoteId?: Map<number, TileFeedback>;
  width: number;
  height: number;
}

const patternCache = new PatternCache();

export function renderRainCanvas(
  ctx: CanvasRenderingContext2D,
  opts: RainRenderOptions
): void {
  const { timeline, beat, devanagari, loopRange, feedbackByNoteId, width, height } = opts;
  if (width <= 0 || height <= 0) return;

  ctx.clearRect(0, 0, width, height);
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0a0e15');
  bg.addColorStop(0.8, '#0f1622');
  bg.addColorStop(1, '#141d2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const lanes = timeline.lanes;
  const headerH = 28;
  const hitLineY = height - 46;
  const rainH = Math.max(80, hitLineY - headerH);
  const beatPx = Math.max(40, Math.min(88, rainH / 6.2));
  const minBeat = beat - 1.2;
  const maxBeat = beat + hitLineY / beatPx + 1.5;

  if (lanes.length === 0) {
    ctx.fillStyle = '#9aa4b2';
    ctx.font = '500 15px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No notes to display — pick a piece or edit notation.', width / 2, height / 2);
    return;
  }

  const sidePad = lanes.length > 9 ? 4 : 10;
  const laneAreaW = Math.max(60, width - sidePad * 2);
  const laneW = laneAreaW / lanes.length;

  for (let i = 0; i < lanes.length; i++) {
    const lx = sidePad + i * laneW;
    if (i % 2 === 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
      ctx.fillRect(lx, 0, laneW, height);
    }
    ctx.strokeStyle = 'rgba(154, 164, 178, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(sidePad + laneAreaW, 0);
  ctx.lineTo(sidePad + laneAreaW, height);
  ctx.stroke();

  const loopBounds = getLoopBeatBounds(timeline.parsed, loopRange);
  if (loopBounds) {
    const top = Math.max(0, hitLineY - (loopBounds.endBeat - beat) * beatPx);
    const bot = Math.min(height, hitLineY - (loopBounds.startBeat - beat) * beatPx);
    if (bot > top) {
      ctx.fillStyle = 'rgba(230, 184, 106, 0.06)';
      ctx.fillRect(sidePad, top, laneAreaW, bot - top);
    }
  }

  for (const bar of timeline.parsed.barRanges) {
    if (bar.startBeat >= minBeat && bar.startBeat <= maxBeat) {
      const y = hitLineY - (bar.startBeat - beat) * beatPx;
      ctx.strokeStyle = 'rgba(230, 184, 106, 0.24)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(sidePad, y);
      ctx.lineTo(sidePad + laneAreaW, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(230, 184, 106, 0.55)';
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Bar ${bar.barIndex + 1}`, sidePad + 4, y - 5);
    }
    for (let b = Math.ceil(bar.startBeat) + 1; b < bar.endBeat; b++) {
      if (b < minBeat || b > maxBeat) continue;
      const y = hitLineY - (b - beat) * beatPx;
      ctx.strokeStyle = 'rgba(154, 164, 178, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sidePad, y);
      ctx.lineTo(sidePad + laneAreaW, y);
      ctx.stroke();
    }
  }

  const visible = getVisibleNotes(timeline.parsed.notes, minBeat, maxBeat);
  const activeSwaraIds = new Set<string>();
  const hGap = Math.max(2, Math.min(6, laneW * 0.1));
  const vSeam = 3;

  for (const note of visible) {
    if (!note.swara || !note.swaraId) continue;
    const laneIdx = timeline.laneBySwaraId.get(note.swaraId);
    if (laneIdx === undefined) continue;

    const meta = getSwaraMeta(note.swara);
    const lx = sidePad + laneIdx * laneW + hGap / 2;
    const tileW = Math.max(10, laneW - hGap);
    const tileTop = hitLineY - (note.startBeat + note.durationBeats - beat) * beatPx + vSeam / 2;
    const tileBot = hitLineY - (note.startBeat - beat) * beatPx - vSeam / 2;
    const tileH = Math.max(8, tileBot - tileTop);
    const isActive =
      note.startBeat <= beat + 0.02 && note.startBeat + note.durationBeats > beat - 0.02;
    if (isActive) activeSwaraIds.add(note.swaraId);

    ctx.save();
    roundRect(ctx, lx, tileTop, tileW, tileH, Math.min(8, tileW * 0.22));
    ctx.fillStyle = meta.color;
    ctx.globalAlpha = note.startBeat + note.durationBeats < beat ? 0.42 : isActive ? 1.0 : 0.9;
    ctx.fill();

    const pat = patternCache.getPattern(ctx, meta.quality, meta.color);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fill();
    }

    if (isActive) {
      ctx.shadowColor = meta.color;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (note.isOutOfRange) {
      ctx.strokeStyle = '#ff6b6b';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (meta.quality === 'komal') {
      ctx.strokeStyle = 'rgba(12, 16, 23, 0.55)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (meta.quality === 'tivra') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lx + 4, tileTop + 2, Math.max(4, tileW - 8), 3);
    }

    const fb = feedbackByNoteId?.get(note.id);
    if (fb) {
      ctx.fillStyle =
        fb.rating === 'hit'
          ? '#4ade80'
          : fb.rating === 'close'
            ? '#facc15'
            : fb.rating === 'octave'
              ? '#c084fc'
              : '#f87171';
      ctx.beginPath();
      ctx.arc(lx + tileW - 7, tileTop + 7, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0c1017';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (note.isOutOfRange && tileH > 14) {
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(lx + 7, tileTop + 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawTileLabel(ctx, note, lx + tileW / 2, tileTop + tileH / 2, tileW, tileH, devanagari);
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = '#e6b86a';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(230, 184, 106, 0.65)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(sidePad, hitLineY);
  ctx.lineTo(sidePad + laneAreaW, hitLineY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = 'rgba(12, 16, 23, 0.9)';
  ctx.fillRect(0, hitLineY + 2, width, height - hitLineY - 2);
  for (let i = 0; i < lanes.length; i++) {
    const lane = lanes[i];
    const meta = getSwaraMeta(lane.swara);
    const cx = sidePad + i * laneW + laneW / 2;
    const isHit = activeSwaraIds.has(lane.swaraId);
    if (isHit) {
      ctx.fillStyle = meta.color;
      roundRect(ctx, sidePad + i * laneW + 2, hitLineY + 5, laneW - 4, 34, 6);
      ctx.fill();
    }
    ctx.fillStyle = isHit ? '#0c1017' : lane.isOutOfRange ? '#ff8f8f' : meta.color;
    const fontSize = lanes.length > 10 ? 11 : lanes.length > 7 ? 12 : 14;
    ctx.font = `${isHit ? 700 : 600} ${fontSize}px ${devanagari ? '"Noto Sans Devanagari", ' : ''}Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatSwaraPlain(lane.swara, lane.octave, devanagari), cx, hitLineY + 22);
  }
}
