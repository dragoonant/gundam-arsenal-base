import { getStageById } from '../data/decks';
import { ROLE_META } from '../data/i18n';
import { getMsById } from '../data/mobileSuits';
import {
  DEFENSE_ZONE_RADIUS,
  getEffectiveStats,
  getLegalDeployBounds,
  isStructureDefended,
  previewDeployLock,
} from '../engine/query';
import { GameState, LanguageMode, MobileSuitCard, StructureState, UnitState } from '../types/game';

export interface FieldViewport {
  padX: number;
  padY: number;
  fieldW: number;
  fieldH: number;
}

export interface DragPreviewState {
  slotIndex: number;
  fieldX: number;
  fieldY: number;
  valid: boolean;
}

export function getFieldViewport(canvasW: number, canvasH: number): FieldViewport {
  const padX = Math.max(14, canvasW * 0.045);
  const padY = Math.max(14, canvasH * 0.045);
  return {
    padX,
    padY,
    fieldW: Math.max(100, canvasW - padX * 2),
    fieldH: Math.max(100, canvasH - padY * 2),
  };
}

// Convert field (x: 0..100, y: 0..100 where y=0 is Player bottom, y=100 is Enemy top) to canvas pixels
export function fieldToCanvas(x: number, y: number, vp: FieldViewport): { px: number; py: number } {
  const px = vp.padX + (x / 100) * vp.fieldW;
  const py = vp.padY + ((100 - y) / 100) * vp.fieldH;
  return { px, py };
}

export function canvasToField(px: number, py: number, vp: FieldViewport): { x: number; y: number } {
  const x = ((px - vp.padX) / vp.fieldW) * 100;
  const y = 100 - ((py - vp.padY) / vp.fieldH) * 100;
  return { x, y };
}

function drawMechaSilhouette(
  ctx: CanvasRenderingContext2D,
  silhouette: MobileSuitCard['silhouette'],
  x: number,
  y: number,
  radius: number,
  color: string,
  isEnemy: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  if (isEnemy) ctx.scale(1, -1);

  // Subtle thruster glow at rear
  const thrGrad = ctx.createRadialGradient(0, radius * 0.72, 1, 0, radius * 0.72, radius * 0.7);
  thrGrad.addColorStop(0, 'rgba(56, 226, 255, 0.85)');
  thrGrad.addColorStop(1, 'rgba(56, 226, 255, 0)');
  ctx.fillStyle = thrGrad;
  ctx.beginPath();
  ctx.arc(0, radius * 0.72, radius * 0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 1.6;

  if (silhouette === 'wing' || silhouette === 'aerial') {
    // Swept HiMAT / Wing binders
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.85);
    ctx.lineTo(radius * 0.98, radius * 0.35);
    ctx.lineTo(radius * 0.35, radius * 0.25);
    ctx.lineTo(0, radius * 0.65);
    ctx.lineTo(-radius * 0.35, radius * 0.25);
    ctx.lineTo(-radius * 0.98, radius * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (silhouette === 'heavy') {
    // Broad armored torso & twin shoulder cannons
    ctx.fillRect(-radius * 0.72, -radius * 0.45, radius * 1.44, radius * 0.95);
    ctx.strokeRect(-radius * 0.72, -radius * 0.45, radius * 1.44, radius * 0.95);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-radius * 0.62, -radius * 0.92, radius * 0.26, radius * 0.55);
    ctx.fillRect(radius * 0.36, -radius * 0.92, radius * 0.26, radius * 0.55);
  } else if (silhouette === 'funnel') {
    // Flared skirt / wing binders + orbiting funnel pips
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.8);
    ctx.lineTo(radius * 0.85, -radius * 0.1);
    ctx.lineTo(radius * 0.65, radius * 0.68);
    ctx.lineTo(-radius * 0.65, radius * 0.68);
    ctx.lineTo(-radius * 0.85, -radius * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-radius * 0.95, -radius * 0.4, 2.5, 0, Math.PI * 2);
    ctx.arc(radius * 0.95, -radius * 0.4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (silhouette === 'zaku') {
    // Rounded domed head + spike shoulder
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.64, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.fillRect(-radius * 0.42, -radius * 0.25, radius * 0.84, radius * 0.24);
    ctx.fillStyle = '#ff3b5c';
    ctx.beginPath();
    ctx.arc(0, -radius * 0.13, radius * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic Gundam angular shoulders + V-fin crest
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.85);
    ctx.lineTo(radius * 0.72, -radius * 0.18);
    ctx.lineTo(radius * 0.46, radius * 0.68);
    ctx.lineTo(-radius * 0.46, radius * 0.68);
    ctx.lineTo(-radius * 0.72, -radius * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Golden V-fin
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.52, -radius * 0.55);
    ctx.lineTo(0, -radius * 0.22);
    ctx.lineTo(radius * 0.52, -radius * 0.55);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStructure(
  ctx: CanvasRenderingContext2D,
  st: StructureState,
  vp: FieldViewport,
  defended: boolean,
  lang: LanguageMode
): void {
  const { px, py } = fieldToCanvas(st.x, st.y, vp);
  const isShip = st.kind === 'ship';
  const r = isShip ? Math.min(vp.fieldW, vp.fieldH) * 0.068 : Math.min(vp.fieldW, vp.fieldH) * 0.052;
  const sideColor = st.side === 'player' ? '#2de2e6' : '#ff3b5c';

  // Defense Zone Circle (防衛エリア)
  if (!st.destroyed) {
    const defRx = (DEFENSE_ZONE_RADIUS / 100) * vp.fieldW;
    const defRy = (DEFENSE_ZONE_RADIUS / 100) * vp.fieldH;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py, defRx, defRy, 0, 0, Math.PI * 2);
    if (defended) {
      ctx.fillStyle = 'rgba(34, 229, 139, 0.15)';
      ctx.strokeStyle = 'rgba(34, 229, 139, 0.82)';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = st.side === 'player' ? 'rgba(45, 226, 230, 0.28)' : 'rgba(255, 59, 92, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fortress Barrier shield dome
  if (!st.destroyed && st.shieldRemaining > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, r * 1.48, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(34, 229, 139, 0.16)';
    ctx.strokeStyle = '#22e58b';
    ctx.lineWidth = 2.4;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Structure chassis
  ctx.save();
  ctx.translate(px, py);
  if (st.destroyed) {
    ctx.fillStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 10px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOST', 0, 3);
    ctx.restore();
    return;
  }

  if (isShip) {
    // Battleship hull
    ctx.fillStyle = st.side === 'player' ? '#0e2c44' : '#3a1120';
    ctx.strokeStyle = sideColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-r * 1.45, 0);
    ctx.lineTo(-r * 0.85, -r * 0.62);
    ctx.lineTo(r * 0.85, -r * 0.62);
    ctx.lineTo(r * 1.45, 0);
    ctx.lineTo(r * 0.85, r * 0.62);
    ctx.lineTo(-r * 0.85, r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bridge core
    ctx.fillStyle = sideColor;
    ctx.fillRect(-r * 0.32, -r * 0.2, r * 0.64, r * 0.4);
  } else {
    // Hexagonal Base installation
    ctx.fillStyle = st.side === 'player' ? '#0c273d' : '#35101d';
    ctx.strokeStyle = sideColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = sideColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Structure HP bar
  const barW = isShip ? Math.max(76, r * 2.6) : Math.max(58, r * 2.2);
  const barH = 6;
  const barY = st.side === 'player' ? r + 6 : -r - 12;
  const pct = Math.max(0, st.hp / st.maxHp);
  ctx.fillStyle = 'rgba(4, 10, 20, 0.85)';
  ctx.fillRect(-barW / 2, barY, barW, barH);
  ctx.fillStyle = pct > 0.5 ? sideColor : pct > 0.25 ? '#ffb703' : '#ff3b5c';
  ctx.fillRect(-barW / 2 + 1, barY + 1, (barW - 2) * pct, barH - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-barW / 2, barY, barW, barH);

  // Label + Defended x0.2 badge
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2e8f0';
  const lbl = isShip
    ? lang === 'jp'
      ? '戦艦'
      : 'SHIP'
    : st.kind === 'base_left'
    ? lang === 'jp'
      ? '左拠点'
      : 'L-BASE'
    : lang === 'jp'
    ? '右拠点'
    : 'R-BASE';
  ctx.fillText(`${lbl} ${Math.round(pct * 100)}%`, 0, barY + (st.side === 'player' ? 16 : -4));

  if (defended) {
    ctx.fillStyle = '#22e58b';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillText('GUARD ×0.2', 0, st.side === 'player' ? -r - 5 : r + 14);
  }
  ctx.restore();
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: GameState,
  options: {
    selectedSlot: number | null;
    dragPreview: DragPreviewState | null;
    lang: LanguageMode;
    playmatImg?: HTMLImageElement | null;
  }
): void {
  const vp = getFieldViewport(width, height);
  const stage = getStageById(state.stageId);

  // 1. Background fill + Playmat image if loaded
  ctx.fillStyle = stage.bgTint;
  ctx.fillRect(0, 0, width, height);

  if (options.playmatImg && options.playmatImg.complete && options.playmatImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    const imgRatio = options.playmatImg.naturalWidth / options.playmatImg.naturalHeight;
    const boxRatio = width / height;
    let dw = width;
    let dh = height;
    let dx = 0;
    let dy = 0;
    if (imgRatio > boxRatio) {
      dw = height * imgRatio;
      dx = (width - dw) / 2;
    } else {
      dh = width / imgRatio;
      dy = (height - dh) / 2;
    }
    ctx.drawImage(options.playmatImg, dx, dy, dw, dh);
    ctx.restore();
  }

  // Climax Boost subtle crimson/amber atmosphere pulse
  if (state.climaxBoost) {
    const grad = ctx.createRadialGradient(width / 2, height / 2, height * 0.15, width / 2, height / 2, Math.max(width, height) * 0.72);
    grad.addColorStop(0, 'rgba(255, 107, 43, 0)');
    grad.addColorStop(1, 'rgba(255, 59, 92, 0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Tactical 2-Lane Radar Grid
  ctx.save();
  ctx.strokeStyle = stage.gridColor;
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= 100; gx += 10) {
    const p1 = fieldToCanvas(gx, 0, vp);
    const p2 = fieldToCanvas(gx, 100, vp);
    ctx.beginPath();
    ctx.moveTo(p1.px, p1.py);
    ctx.lineTo(p2.px, p2.py);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 100; gy += 10) {
    const p1 = fieldToCanvas(0, gy, vp);
    const p2 = fieldToCanvas(100, gy, vp);
    ctx.beginPath();
    ctx.moveTo(p1.px, p1.py);
    ctx.lineTo(p2.px, p2.py);
    ctx.stroke();
  }

  // Center Lane Divider (FIELD-3: midfield only, opens at Battleship Aprons y<22 & y>78)
  const divTop = fieldToCanvas(50, 78, vp);
  const divBot = fieldToCanvas(50, 22, vp);
  ctx.strokeStyle = 'rgba(45, 226, 230, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(divTop.px, divTop.py);
  ctx.lineTo(divBot.px, divBot.py);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center Midline (y = 50)
  const midL = fieldToCanvas(0, 50, vp);
  const midR = fieldToCanvas(100, 50, vp);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(midL.px, midL.py);
  ctx.lineTo(midR.px, midR.py);
  ctx.stroke();

  // Lane labels
  ctx.font = '700 11px Rajdhani, sans-serif';
  ctx.fillStyle = 'rgba(148, 185, 225, 0.45)';
  ctx.textAlign = 'center';
  const lblL = fieldToCanvas(25, 50, vp);
  const lblR = fieldToCanvas(75, 50, vp);
  ctx.fillText(options.lang === 'jp' ? '左レーン' : 'LEFT LANE', lblL.px, lblL.py - 4);
  ctx.fillText(options.lang === 'jp' ? '右レーン' : 'RIGHT LANE', lblR.px, lblR.py - 4);
  ctx.restore();

  // 3. Highlight Player Legal Deployment Zone while dragging a Ready unit
  if (options.dragPreview) {
    for (const lane of [0, 1] as const) {
      const b = getLegalDeployBounds(state, 'player', lane);
      const topLeft = fieldToCanvas(lane === 0 ? 4 : 52, b.maxY, vp);
      const botRight = fieldToCanvas(lane === 0 ? 48 : 96, b.minY, vp);
      ctx.save();
      ctx.fillStyle = 'rgba(45, 226, 230, 0.12)';
      ctx.strokeStyle = 'rgba(45, 226, 230, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(topLeft.px, topLeft.py, botRight.px - topLeft.px, botRight.py - topLeft.py);
      ctx.strokeRect(topLeft.px, topLeft.py, botRight.px - topLeft.px, botRight.py - topLeft.py);
      ctx.restore();
    }
  }

  // 4. Structures (Bases & Battleships)
  for (const st of state.structures) {
    drawStructure(ctx, st, vp, isStructureDefended(state, st), options.lang);
  }

  // 5. Lock-On Tether Lines (drawn beneath units)
  for (const u of state.units) {
    if (u.status !== 'active' || !u.targetId || u.targetType === 'none') continue;
    let tx: number | null = null;
    let ty: number | null = null;
    if (u.targetType === 'unit') {
      const tu = state.units.find((e) => e.uid === u.targetId && e.status === 'active');
      if (tu) {
        tx = tu.x;
        ty = tu.y;
      }
    } else {
      const ts = state.structures.find((s) => s.id === u.targetId && !s.destroyed);
      if (ts) {
        tx = ts.x;
        ty = ts.y;
      }
    }
    if (tx === null || ty === null) continue;
    const p1 = fieldToCanvas(u.x, u.y, vp);
    const p2 = fieldToCanvas(tx, ty, vp);
    ctx.save();
    ctx.strokeStyle =
      u.side === 'player'
        ? options.selectedSlot === u.slotIndex
          ? 'rgba(45, 226, 230, 0.92)'
          : 'rgba(45, 226, 230, 0.38)'
        : 'rgba(255, 59, 92, 0.34)';
    ctx.lineWidth = options.selectedSlot === u.slotIndex && u.side === 'player' ? 2.2 : 1.3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.px, p1.py);
    ctx.lineTo(p2.px, p2.py);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Recent Weapon Beams / Slashes / Explosions (from last 5 ticks)
  const recent = state.events.filter((e) => state.tick - e.tick <= 5 && e.sourceX !== undefined && e.targetX !== undefined);
  for (const ev of recent) {
    const age = (state.tick - ev.tick) / 5;
    const alpha = Math.max(0.15, 1 - age);
    const p1 = fieldToCanvas(ev.sourceX!, ev.sourceY!, vp);
    const p2 = fieldToCanvas(ev.targetX!, ev.targetY!, vp);

    ctx.save();
    if (ev.kind === 'attack' || ev.kind === 'crit' || ev.kind === 'guard' || ev.kind === 'dodge') {
      ctx.strokeStyle = ev.side === 'player' ? `rgba(56, 226, 255, ${alpha})` : `rgba(255, 80, 120, ${alpha})`;
      ctx.lineWidth = ev.kind === 'crit' ? 4 : 2.2;
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.stroke();

      // Floating combat pop
      if (ev.amount && ev.amount > 0) {
        ctx.font = ev.kind === 'crit' ? '800 13px "JetBrains Mono", monospace' : '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle =
          ev.kind === 'crit'
            ? `rgba(255, 214, 10, ${alpha})`
            : ev.kind === 'guard'
            ? `rgba(148, 210, 255, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
        const popY = p2.py - 16 - age * 14;
        ctx.fillText(ev.kind === 'crit' ? `CRIT -${ev.amount}` : `-${ev.amount}`, p2.px, popY);
      } else if (ev.kind === 'dodge') {
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(56, 226, 255, ${alpha})`;
        ctx.fillText('DODGE', p2.px, p2.py - 18 - age * 12);
      }
    } else if (ev.kind === 'sp_resolve' || ev.kind === 'ability_used') {
      // High-energy beam / detonation ring
      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p2.px, p2.py, 14 + age * 28, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 183, 3, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (ev.kind === 'unit_destroyed' || ev.kind === 'base_destroyed') {
      ctx.beginPath();
      ctx.arc(p2.px, p2.py, 16 + age * 36, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 107, 43, ${alpha * 0.5})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 220, 110, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Escort Drones
  for (const dr of state.drones) {
    const p = fieldToCanvas(dr.x, dr.y, vp);
    ctx.save();
    ctx.fillStyle = dr.side === 'player' ? '#38e2ff' : '#fb7185';
    ctx.beginPath();
    ctx.moveTo(p.px, p.py - 5);
    ctx.lineTo(p.px + 5, p.py + 4);
    ctx.lineTo(p.px - 5, p.py + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 8. Active Units
  const unitR = Math.max(13, Math.min(20, Math.min(vp.fieldW, vp.fieldH) * 0.036));
  for (const u of state.units) {
    if (u.status !== 'active') continue;
    drawUnit(ctx, state, u, vp, unitR, options.selectedSlot === u.slotIndex && u.side === 'player');
  }

  // 9. Live Drag-to-Deploy Drop Marker & Lock-On Preview
  if (options.dragPreview) {
    const dp = options.dragPreview;
    const p = fieldToCanvas(dp.fieldX, dp.fieldY, vp);
    const lock = previewDeployLock(state, 'player', dp.slotIndex, dp.fieldX, dp.fieldY);

    ctx.save();
    if (lock.targetType !== 'none') {
      const lp = fieldToCanvas(lock.targetX, lock.targetY, vp);
      ctx.strokeStyle = dp.valid ? '#2de2e6' : '#ff3b5c';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(lp.px, lp.py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(lp.px, lp.py, 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(p.px, p.py, unitR + 6, 0, Math.PI * 2);
    ctx.fillStyle = dp.valid ? 'rgba(45, 226, 230, 0.25)' : 'rgba(255, 59, 92, 0.25)';
    ctx.strokeStyle = dp.valid ? '#2de2e6' : '#ff3b5c';
    ctx.lineWidth = 2.5;
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 11px Rajdhani, sans-serif';
    ctx.fillStyle = dp.valid ? '#67e8f9' : '#fda4af';
    ctx.textAlign = 'center';
    ctx.fillText(dp.valid ? 'DROP TO SORTIE' : 'OUTSIDE ZONE', p.px, p.py - unitR - 10);
    ctx.restore();
  }
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  u: UnitState,
  vp: FieldViewport,
  r: number,
  isSelected: boolean
): void {
  const { px, py } = fieldToCanvas(u.x, u.y, vp);
  const ms = getMsById(u.msId);
  const roleColor = ROLE_META[u.role].color;
  const eff = getEffectiveStats(state, u);

  ctx.save();
  if (u.stealthRemaining > 0) ctx.globalAlpha = u.side === 'player' ? 0.55 : 0.22;

  // Selected weapon range ring
  if (isSelected) {
    const rx = (eff.weaponRange / 100) * vp.fieldW;
    const ry = (eff.weaponRange / 100) * vp.fieldH;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(45, 226, 230, 0.55)';
    ctx.fillStyle = 'rgba(45, 226, 230, 0.06)';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Role Base Ring under unit
  ctx.beginPath();
  ctx.arc(px, py, r + 3, 0, Math.PI * 2);
  ctx.fillStyle = u.side === 'player' ? 'rgba(6, 20, 38, 0.88)' : 'rgba(38, 8, 18, 0.88)';
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#ffffff' : roleColor;
  ctx.lineWidth = isSelected ? 3 : 2.2;
  ctx.stroke();

  // Barrier ring
  if (u.barrierHp > 0) {
    ctx.beginPath();
    ctx.arc(px, py, r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#38e2ff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Hit flash / Berserk glow
  if (state.tick - u.lastHitTick <= 2) {
    ctx.beginPath();
    ctx.arc(px, py, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();
  } else if (u.berserkActive || u.transformed) {
    ctx.beginPath();
    ctx.arc(px, py, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Animated Mecha Silhouette
  const lungeOffset = state.tick - u.lastAttackTick <= 2 ? (u.side === 'player' ? -4 : 4) : 0;
  drawMechaSilhouette(
    ctx,
    ms?.silhouette ?? 'gundam',
    px,
    py + lungeOffset,
    r * 0.88,
    ms?.accentColor ?? roleColor,
    u.side === 'enemy'
  );

  // Role Kanji Pip (殲 / 制 / 防)
  ctx.fillStyle = roleColor;
  ctx.beginPath();
  ctx.arc(px + r * 0.72, py - r * 0.72, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#040a14';
  ctx.font = '900 9px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ROLE_META[u.role].shortJp, px + r * 0.72, py - r * 0.72 + 3.2);

  // Unit HP bar
  const barW = r * 2.5;
  const barH = 4.5;
  const pct = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(4, 10, 20, 0.9)';
  ctx.fillRect(px - barW / 2, py + r + 5, barW, barH);
  ctx.fillStyle = u.side === 'player' ? '#22e58b' : '#ff3b5c';
  ctx.fillRect(px - barW / 2 + 0.5, py + r + 5.5, (barW - 1) * pct, barH - 1);

  // Short unit name
  ctx.font = '700 9.5px Rajdhani, sans-serif';
  ctx.fillStyle = u.side === 'player' ? '#e2f4ff' : '#fecdd3';
  ctx.textAlign = 'center';
  const shortName = (ms?.nameEn ?? u.msId).replace(/^Gundam\s+/i, '').slice(0, 14);
  ctx.fillText(shortName, px, py + r + 19);

  // Status tag (STUN / TAUNT / MOVING)
  if (u.stunRemaining > 0) {
    ctx.fillStyle = '#fde047';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillText('STUN', px, py - r - 6);
  } else if (u.relocatingToStructureId) {
    ctx.fillStyle = '#22e58b';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillText('RELOCATE', px, py - r - 6);
  } else if (u.tauntRemaining > 0) {
    ctx.fillStyle = '#f97316';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillText('TAUNT', px, py - r - 6);
  }

  ctx.restore();
}
