import { formatSwaraPlain, getSwaraMeta } from '../music/swaras';
import { getLoopBeatBounds, getVisibleNotes } from '../music/timeline';
import type { LoopRange, TileFeedback, TimelineData } from '../music/types';
import { PatternCache } from './patterns';
import {
  drawActiveLaneBeam,
  drawHitRipple,
  drawMelodyGuide,
  drawTileGloss,
  drawTileLabel,
  roundRect,
} from './rainHelpers';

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
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.75, '#fff7ef');
  bg.addColorStop(1, '#ffedd9');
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
    ctx.fillStyle = '#84654f';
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
      ctx.fillStyle = 'rgba(234, 88, 12, 0.04)';
      ctx.fillRect(lx, 0, laneW, height);
    }
    ctx.strokeStyle = 'rgba(194, 65, 12, 0.14)';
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
      ctx.fillStyle = 'rgba(249, 115, 22, 0.10)';
      ctx.fillRect(sidePad, top, laneAreaW, bot - top);
    }
  }

  for (const bar of timeline.parsed.barRanges) {
    if (bar.startBeat >= minBeat && bar.startBeat <= maxBeat) {
      const y = hitLineY - (bar.startBeat - beat) * beatPx;
      ctx.strokeStyle = 'rgba(194, 65, 12, 0.34)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(sidePad, y);
      ctx.lineTo(sidePad + laneAreaW, y);
      ctx.stroke();
      ctx.fillStyle = '#c2410c';
      ctx.font = '700 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Bar ${bar.barIndex + 1}`, sidePad + 4, y - 5);
    }
    for (let b = Math.ceil(bar.startBeat) + 1; b < bar.endBeat; b++) {
      if (b < minBeat || b > maxBeat) continue;
      const y = hitLineY - (b - beat) * beatPx;
      ctx.strokeStyle = 'rgba(194, 65, 12, 0.10)';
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

  // Draw active lane vertical glow beams behind the tiles.
  for (const note of visible) {
    if (!note.swara || !note.swaraId) continue;
    const isActive =
      note.startBeat <= beat + 0.02 && note.startBeat + note.durationBeats > beat - 0.02;
    if (!isActive) continue;
    activeSwaraIds.add(note.swaraId);
    const laneIdx = timeline.laneBySwaraId.get(note.swaraId);
    if (laneIdx !== undefined) {
      drawActiveLaneBeam(
        ctx,
        sidePad + laneIdx * laneW,
        laneW,
        hitLineY,
        getSwaraMeta(note.swara).color
      );
    }
  }

  // Subtle melodic contour line connecting upcoming notes.
  drawMelodyGuide(ctx, visible, timeline.laneBySwaraId, sidePad, laneW, hitLineY, beat, beatPx);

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
    const isPast = note.startBeat + note.durationBeats < beat;

    ctx.save();
    roundRect(ctx, lx, tileTop, tileW, tileH, Math.min(8, tileW * 0.22));
    ctx.fillStyle = meta.color;
    ctx.globalAlpha = isPast ? 0.26 : isActive ? 1.0 : 0.94;
    ctx.fill();

    const pat = patternCache.getPattern(ctx, meta.quality, meta.color);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fill();
    }

    if (!isPast) drawTileGloss(ctx, lx, tileTop, tileW, tileH);

    if (isActive) {
      ctx.shadowColor = 'rgba(234, 88, 12, 0.55)';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (note.isOutOfRange) {
      ctx.strokeStyle = '#be123c';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (meta.quality === 'komal') {
      ctx.strokeStyle = '#c2410c';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (meta.quality === 'tivra') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lx + 4, tileTop + 2, Math.max(4, tileW - 8), 3);
    } else {
      ctx.strokeStyle = 'rgba(124, 45, 18, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const fb = feedbackByNoteId?.get(note.id);
    if (fb) {
      ctx.fillStyle =
        fb.rating === 'hit'
          ? '#16a34a'
          : fb.rating === 'close'
            ? '#eab308'
            : fb.rating === 'octave'
              ? '#9333ea'
              : '#e11d48';
      ctx.beginPath();
      ctx.arc(lx + tileW - 7, tileTop + 7, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (note.isOutOfRange && tileH > 14) {
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.arc(lx + 7, tileTop + 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawTileLabel(ctx, note, lx + tileW / 2, tileTop + tileH / 2, tileW, tileH, devanagari);
    ctx.restore();

    // Expanding ripple on the hit line when a note lands.
    const ageBeats = beat - note.startBeat;
    if (ageBeats >= 0 && ageBeats <= 0.42) {
      drawHitRipple(ctx, lx + tileW / 2, hitLineY, laneW, ageBeats, meta.color);
    }
  }

  // Hit line with gentle beat pulse.
  const beatPhase = beat >= 0 ? beat - Math.floor(beat) : 1;
  const beatPulse = beatPhase < 0.2 ? 1 - beatPhase / 0.2 : 0;
  ctx.save();
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 2.6 + beatPulse * 1.4;
  ctx.shadowColor = `rgba(234, 88, 12, ${0.35 + beatPulse * 0.35})`;
  ctx.shadowBlur = 8 + beatPulse * 8;
  ctx.beginPath();
  ctx.moveTo(sidePad, hitLineY);
  ctx.lineTo(sidePad + laneAreaW, hitLineY);
  ctx.stroke();
  ctx.restore();

  // Bottom lane strip.
  ctx.fillStyle = 'rgba(255, 247, 237, 0.96)';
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
    ctx.fillStyle = isHit ? meta.textColor : lane.isOutOfRange ? '#be123c' : meta.colorDark;
    const fontSize = lanes.length > 10 ? 11 : lanes.length > 7 ? 12 : 14;
    ctx.font = `700 ${fontSize}px ${devanagari ? '"Noto Sans Devanagari", ' : ''}Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatSwaraPlain(lane.swara, lane.octave, devanagari), cx, hitLineY + 22);
  }
}
