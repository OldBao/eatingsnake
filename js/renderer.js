// js/renderer.js
import { CONFIG } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const floorW = CONFIG.GRID_COLS * CONFIG.CELL_SIZE;
    const floorH = CONFIG.GRID_ROWS * CONFIG.CELL_SIZE;
    canvas.width = floorW * 2 + CONFIG.FLOOR_GAP;
    canvas.height = floorH + 60;
    this.floorW = floorW;
    this.floorH = floorH;
    this.hudH = 60;
  }

  clear() {
    this.ctx.fillStyle = '#1a1a2e';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  getFloorOrigin(floor) {
    const x = floor === 0 ? 0 : this.floorW + CONFIG.FLOOR_GAP;
    return { x, y: this.hudH };
  }

  drawGrid() {
    for (let f = 0; f < 2; f++) {
      const origin = this.getFloorOrigin(f);
      this.ctx.fillStyle = f === 0 ? '#16213e' : '#1a1a2e';
      this.ctx.fillRect(origin.x, origin.y, this.floorW, this.floorH);
      this.ctx.strokeStyle = '#ffffff10';
      this.ctx.lineWidth = 0.5;
      for (let c = 0; c <= CONFIG.GRID_COLS; c++) {
        const x = origin.x + c * CONFIG.CELL_SIZE;
        this.ctx.beginPath();
        this.ctx.moveTo(x, origin.y);
        this.ctx.lineTo(x, origin.y + this.floorH);
        this.ctx.stroke();
      }
      for (let r = 0; r <= CONFIG.GRID_ROWS; r++) {
        const y = origin.y + r * CONFIG.CELL_SIZE;
        this.ctx.beginPath();
        this.ctx.moveTo(origin.x, y);
        this.ctx.lineTo(origin.x + this.floorW, y);
        this.ctx.stroke();
      }
      this.ctx.fillStyle = '#ffffff80';
      this.ctx.font = '12px monospace';
      this.ctx.fillText(f === 0 ? 'Floor 1 (Up)' : 'Floor 2 (Down)', origin.x + 5, origin.y + 15);
    }
  }

  drawHUD(playerEnergy, snakesRemaining, ability) {
    this.ctx.fillStyle = '#e0e0e0';
    this.ctx.font = 'bold 16px monospace';
    this.ctx.fillText(`Energy: ${playerEnergy} / ${CONFIG.ENERGY_TARGET}`, 10, 25);
    this.ctx.fillText(`Snakes: ${snakesRemaining}`, 10, 45);

    if (ability) {
      const x = this.canvas.width - 180;
      this.ctx.fillStyle = ability.type === 'speed' ? '#ffd93d' : '#38bdf8';
      this.ctx.font = 'bold 14px monospace';
      const label = ability.type === 'speed'
        ? `Dash [Shift] x${ability.usesLeft}`
        : `Shield [Q]`;
      this.ctx.fillText(label, x, 25);
      if (ability.cooldown > 0) {
        this.ctx.fillStyle = '#555';
        this.ctx.fillRect(x, 32, 120, 8);
        const pct = 1 - ability.cooldown / CONFIG.ABILITY_DASH_COOLDOWN_TICKS;
        this.ctx.fillStyle = '#ffd93d';
        this.ctx.fillRect(x, 32, 120 * pct, 8);
      }
    }
  }

  drawShieldEffect(snake) {
    const cs = CONFIG.CELL_SIZE;
    const head = snake.segments[0];
    const origin = this.getFloorOrigin(head.floor);
    const cx = origin.x + head.col * cs + cs / 2;
    const cy = origin.y + head.row * cs + cs / 2;
    this.ctx.save();
    this.ctx.strokeStyle = '#38bdf8';
    this.ctx.lineWidth = 2;
    this.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Date.now() / 100);
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, cs * 0.7, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.restore();
  }

  drawHazards(poisonZones, traps) {
    const cs = CONFIG.CELL_SIZE;
    // Poison zones: pulsing purple patches
    for (const zone of poisonZones) {
      const origin = this.getFloorOrigin(zone.floor);
      this.ctx.save();
      this.ctx.globalAlpha = 0.25 + 0.1 * Math.sin(Date.now() / 300);
      this.ctx.fillStyle = '#a855f7';
      this.ctx.fillRect(
        origin.x + zone.col * cs,
        origin.y + zone.row * cs,
        zone.size * cs,
        zone.size * cs
      );
      this.ctx.restore();
    }
    // Traps: small orange circles (deceptive, looks like food)
    for (const trap of traps) {
      if (!trap.active) continue;
      const origin = this.getFloorOrigin(trap.floor);
      const cx = origin.x + trap.col * cs + cs / 2;
      const cy = origin.y + trap.row * cs + cs / 2;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, cs * 0.25, 0, Math.PI * 2);
      this.ctx.fillStyle = '#fb923c';
      this.ctx.fill();
    }
  }

  drawStairs(stairs) {
    const colors = ['#ff6b6b', '#ffd93d', '#6bcb77'];
    for (const s of stairs) {
      const origin = this.getFloorOrigin(s.floor);
      const x = origin.x + s.col * CONFIG.CELL_SIZE;
      const y = origin.y + s.row * CONFIG.CELL_SIZE;
      this.ctx.fillStyle = colors[s.pairId % colors.length];
      this.ctx.globalAlpha = 0.4;
      this.ctx.fillRect(x, y, CONFIG.CELL_SIZE, CONFIG.CELL_SIZE);
      this.ctx.globalAlpha = 1;
      this.ctx.fillStyle = colors[s.pairId % colors.length];
      const label = s.targetFloor > s.floor ? 'UP' : 'DN';
      this.ctx.font = '8px monospace';
      this.ctx.fillText(label, x + 1, y + 12);
    }
  }

  drawSnake(snake, playerEnergy, graceActive = false) {
    const cs = CONFIG.CELL_SIZE;

    if (graceActive && snake.isPlayer) {
      this.ctx.globalAlpha = Date.now() % 400 < 200 ? 0.3 : 1.0;
    }

    // Determine display color based on relative energy to player
    let bodyColor, headColor;
    if (snake.isPlayer || playerEnergy == null) {
      bodyColor = snake.color + '99';
      headColor = snake.color;
    } else if (snake.energy < playerEnergy) {
      // Weaker: greenish tint
      bodyColor = '#6bcb7799';
      headColor = '#6bcb77';
    } else {
      // Stronger or equal: reddish tint
      bodyColor = '#ff6b6b99';
      headColor = '#ff6b6b';
    }

    for (let i = 1; i < snake.segments.length; i++) {
      const seg = snake.segments[i];
      const origin = this.getFloorOrigin(seg.floor);
      this.ctx.fillStyle = bodyColor;
      this.ctx.fillRect(origin.x + seg.col * cs + 1, origin.y + seg.row * cs + 1, cs - 2, cs - 2);
    }
    const head = snake.segments[0];
    const origin = this.getFloorOrigin(head.floor);
    this.ctx.fillStyle = headColor;
    this.ctx.fillRect(origin.x + head.col * cs + 1, origin.y + head.row * cs + 1, cs - 2, cs - 2);
    this.ctx.fillStyle = '#000';
    const text = String(snake.energy);
    this.ctx.font = text.length >= 3 ? 'bold 7px monospace' : 'bold 9px monospace';
    this.ctx.fillText(text, origin.x + head.col * cs + 2, origin.y + head.row * cs + 12);

    if (graceActive && snake.isPlayer) {
      this.ctx.globalAlpha = 1.0;
    }
  }

  drawItems(items) {
    const cs = CONFIG.CELL_SIZE;
    for (const item of items) {
      const origin = this.getFloorOrigin(item.floor);
      const cx = origin.x + item.col * cs + cs / 2;
      const cy = origin.y + item.row * cs + cs / 2;
      const r = cs * 0.3;

      // Glow effect
      this.ctx.globalAlpha = 0.3;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
      this.ctx.fillStyle = item.type === 'food' ? '#6bcb77' :
                           item.type === 'speed' ? '#ffd93d' :
                           item.type === 'shield' ? '#38bdf8' : '#ff6b6b';
      this.ctx.fill();
      this.ctx.globalAlpha = 1;

      if (item.type === 'food') {
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
        this.ctx.fillStyle = '#6bcb77';
        this.ctx.fill();
      } else if (item.type === 'speed') {
        // Lightning bolt shape
        this.ctx.fillStyle = '#ffd93d';
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 2, cy - r);
        this.ctx.lineTo(cx + 3, cy - 1);
        this.ctx.lineTo(cx, cy);
        this.ctx.lineTo(cx + 2, cy + r);
        this.ctx.lineTo(cx - 3, cy + 1);
        this.ctx.lineTo(cx, cy);
        this.ctx.closePath();
        this.ctx.fill();
      } else if (item.type === 'shield') {
        // Diamond shape
        this.ctx.fillStyle = '#38bdf8';
        this.ctx.beginPath();
        this.ctx.moveTo(cx, cy - r);
        this.ctx.lineTo(cx + r, cy);
        this.ctx.lineTo(cx, cy + r);
        this.ctx.lineTo(cx - r, cy);
        this.ctx.closePath();
        this.ctx.fill();
      } else if (item.type === 'bomb') {
        // Red circle with lines
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
        this.ctx.fillStyle = '#ff6b6b';
        this.ctx.fill();
        this.ctx.strokeStyle = '#ff6b6b';
        this.ctx.lineWidth = 1;
        for (let a = 0; a < 4; a++) {
          const angle = (a / 4) * Math.PI * 2;
          this.ctx.beginPath();
          this.ctx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
          this.ctx.lineTo(cx + Math.cos(angle) * (r + 3), cy + Math.sin(angle) * (r + 3));
          this.ctx.stroke();
        }
      }
    }
  }

  drawEventBanner(event) {
    if (!event) return;
    this.ctx.save();
    this.ctx.textAlign = 'center';
    this.ctx.font = 'bold 18px monospace';
    this.ctx.fillStyle = event.color;
    const cx = this.canvas.width / 2;
    this.ctx.fillText(event.label, cx, this.hudH - 5);
    // Countdown bar
    const barW = 200;
    const pct = event.ticksLeft / event.duration;
    this.ctx.fillStyle = '#333';
    this.ctx.fillRect(cx - barW / 2, this.hudH - 2, barW, 4);
    this.ctx.fillStyle = event.color;
    this.ctx.fillRect(cx - barW / 2, this.hudH - 2, barW * pct, 4);
    this.ctx.textAlign = 'start';
    this.ctx.restore();
  }

  drawZoneWarning(zoneInset, zoneTick) {
    const cs = CONFIG.CELL_SIZE;
    const maxInset = Math.floor((CONFIG.GRID_COLS - CONFIG.ZONE_MIN_SIZE) / 2);
    if (zoneTick < CONFIG.ZONE_GRACE_TICKS || zoneInset >= maxInset) return;

    const ticksSinceGrace = zoneTick - CONFIG.ZONE_GRACE_TICKS;
    const ticksUntilShrink = CONFIG.ZONE_SHRINK_INTERVAL_TICKS - (ticksSinceGrace % CONFIG.ZONE_SHRINK_INTERVAL_TICKS);

    // Draw subtle red border at current zone edge
    for (let f = 0; f < 2; f++) {
      const origin = this.getFloorOrigin(f);
      this.ctx.save();
      this.ctx.strokeStyle = '#ff4444';
      this.ctx.lineWidth = 2;
      this.ctx.globalAlpha = 0.4;
      const x = origin.x + zoneInset * cs;
      const y = origin.y + zoneInset * cs;
      const w = (CONFIG.GRID_COLS - 2 * zoneInset) * cs;
      const h = (CONFIG.GRID_ROWS - 2 * zoneInset) * cs;
      this.ctx.strokeRect(x, y, w, h);
      this.ctx.restore();
    }

    // Pulsing red warning when shrink is imminent
    if (ticksUntilShrink <= CONFIG.ZONE_WARNING_TICKS) {
      const nextInset = zoneInset;
      for (let f = 0; f < 2; f++) {
        const origin = this.getFloorOrigin(f);
        this.ctx.save();
        this.ctx.globalAlpha = 0.2 + 0.2 * Math.sin(Date.now() / 100);
        this.ctx.fillStyle = '#ff0000';
        // Top row
        this.ctx.fillRect(origin.x + nextInset * cs, origin.y + nextInset * cs, (CONFIG.GRID_COLS - 2 * nextInset) * cs, cs);
        // Bottom row
        this.ctx.fillRect(origin.x + nextInset * cs, origin.y + (CONFIG.GRID_ROWS - 1 - nextInset) * cs, (CONFIG.GRID_COLS - 2 * nextInset) * cs, cs);
        // Left col
        this.ctx.fillRect(origin.x + nextInset * cs, origin.y + nextInset * cs, cs, (CONFIG.GRID_ROWS - 2 * nextInset) * cs);
        // Right col
        this.ctx.fillRect(origin.x + (CONFIG.GRID_COLS - 1 - nextInset) * cs, origin.y + nextInset * cs, cs, (CONFIG.GRID_ROWS - 2 * nextInset) * cs);
        this.ctx.restore();
      }
    }
  }

  drawBountyGlow(snakes, bountyId) {
    if (bountyId == null) return;
    const cs = CONFIG.CELL_SIZE;
    for (const snake of snakes) {
      if (!snake.alive || snake.id !== bountyId) continue;
      const head = snake.segments[0];
      const origin = this.getFloorOrigin(head.floor);
      const cx = origin.x + head.col * cs + cs / 2;
      const cy = origin.y + head.row * cs + cs / 2;
      this.ctx.save();
      this.ctx.strokeStyle = '#ffd93d';
      this.ctx.lineWidth = 2;
      this.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Date.now() / 150);
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, cs * 0.8, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  drawControlsHint(elapsed) {
    if (elapsed >= CONFIG.CONTROLS_HINT_MS) return;
    const remaining = CONFIG.CONTROLS_HINT_MS - elapsed;
    const alpha = remaining < 1000 ? remaining / 1000 : 1;
    this.ctx.save();
    this.ctx.globalAlpha = alpha * 0.7;
    const text = 'WASD/Arrows: move | Space: pause | Shift: dash | Q: shield';
    this.ctx.font = '12px monospace';
    const tw = this.ctx.measureText(text).width;
    const x = this.canvas.width / 2 - tw / 2 - 10;
    const y = this.canvas.height - 30;
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(x, y - 14, tw + 20, 22);
    this.ctx.fillStyle = '#fff';
    this.ctx.fillText(text, x + 10, y + 2);
    this.ctx.restore();
  }

  drawKillFeed(feed) {
    if (feed.length === 0) return;
    const now = Date.now();
    this.ctx.save();
    this.ctx.font = '11px monospace';
    this.ctx.textAlign = 'right';
    const x = this.canvas.width - 10;
    for (let i = 0; i < feed.length; i++) {
      const entry = feed[feed.length - 1 - i];
      const age = now - entry.time;
      const alpha = age > CONFIG.KILL_FEED_DURATION_MS - 1000
        ? (CONFIG.KILL_FEED_DURATION_MS - age) / 1000
        : 1;
      const y = this.hudH + 20 + i * 18;
      this.ctx.globalAlpha = alpha * 0.7;
      this.ctx.fillStyle = '#000';
      const tw = this.ctx.measureText(entry.text).width;
      this.ctx.fillRect(x - tw - 10, y - 12, tw + 16, 16);
      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = '#fff';
      this.ctx.fillText(entry.text, x - 2, y);
    }
    this.ctx.textAlign = 'start';
    this.ctx.restore();
  }

  drawDeathAnim(anim) {
    const cs = CONFIG.CELL_SIZE;
    const progress = anim.frame / CONFIG.DEATH_ANIM_FRAMES;
    this.ctx.save();
    this.ctx.globalAlpha = 1 - progress;
    // Calculate center of segments
    let cx = 0, cy = 0;
    for (const seg of anim.segments) {
      const origin = this.getFloorOrigin(seg.floor);
      cx += origin.x + seg.col * cs + cs / 2;
      cy += origin.y + seg.row * cs + cs / 2;
    }
    cx /= anim.segments.length;
    cy /= anim.segments.length;
    const scale = 1 - progress * 0.5;
    for (const seg of anim.segments) {
      const origin = this.getFloorOrigin(seg.floor);
      const sx = origin.x + seg.col * cs + cs / 2;
      const sy = origin.y + seg.row * cs + cs / 2;
      // Move outward from center
      const dx = sx - cx;
      const dy = sy - cy;
      const px = sx + dx * progress * 3;
      const py = sy + dy * progress * 3;
      this.ctx.fillStyle = anim.color;
      this.ctx.fillRect(
        px - cs * scale / 2,
        py - cs * scale / 2,
        cs * scale,
        cs * scale
      );
    }
    this.ctx.restore();
  }
}
