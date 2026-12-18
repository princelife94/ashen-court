/** Canvas 局内反馈：粒子、状态数字、屏幕动势与动作队列。 */

const PARTICLE_LIMIT = 720;
const DEFAULT_PARTICLES = 24;
const particles = [];
const floatingTexts = [];
const animations = [];
const pendingTimers = new Set();
let shakeAmount = 0;
let activeBanner = null;
let animationSerial = 0;

const SUIT_COLORS = Object.freeze({
  Ember: '#ff7048',
  Tide: '#59c9ed',
  Thorn: '#83d883',
  Star: '#c69aff',
  Neutral: '#f2d492',
});

const randomRange = (minimum, maximum) => minimum + Math.random() * (maximum - minimum);

function normalizedColor(color, fallback = '#f2d492') {
  return typeof color === 'string' && color.length > 0 ? color : fallback;
}

function emitParticle(x, y, options = {}) {
  if (particles.length >= PARTICLE_LIMIT) particles.shift();
  const angle = options.angle ?? randomRange(0, Math.PI * 2);
  const speed = options.speed ?? randomRange(45, 210);
  particles.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    gravity: options.gravity ?? 30,
    drag: options.drag ?? 0.985,
    age: 0,
    life: options.life ?? randomRange(0.45, 1.2),
    size: options.size ?? randomRange(2, 6),
    color: normalizedColor(options.color),
    kind: options.kind ?? 'spark',
    rotation: randomRange(0, Math.PI * 2),
    spin: randomRange(-5, 5),
  });
}

function emitRing(x, y, color, count, radius, kind, options = {}) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.PI * 2 * index / count + randomRange(-0.08, 0.08);
    emitParticle(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, {
      color,
      kind,
      angle,
      speed: options.speed ?? randomRange(65, 185),
      life: options.life ?? randomRange(0.45, 0.95),
      size: options.size ?? randomRange(2, 5),
      gravity: options.gravity ?? 24,
    });
  }
}

function addFloatingText(value, x, y, color, options = {}) {
  floatingTexts.push({
    value: String(value),
    x,
    y,
    age: 0,
    life: options.life ?? 1.1,
    color: normalizedColor(color),
    size: options.size ?? 31,
    drift: options.drift ?? -42,
    outline: options.outline ?? 'rgba(20,16,22,0.9)',
  });
}

/** 普通爆发；适用于召唤、出牌或受击点。 */
export function burst(x, y, color = '#f2d492', count = DEFAULT_PARTICLES, kind = 'spark') {
  emitRing(x, y, color, Math.max(1, count), 4, kind);
}

/** 烬火喷发，粒子向上卷升并渐渐消散。 */
export function emberBurst(x, y, count = 32) {
  for (let index = 0; index < count; index += 1) {
    emitParticle(x + randomRange(-22, 22), y + randomRange(-9, 9), {
      color: ['#ff7048', '#ffb35c', '#ffe1a0'][index % 3],
      kind: 'ember',
      angle: randomRange(-Math.PI * 0.82, -Math.PI * 0.18),
      speed: randomRange(45, 170),
      gravity: -52,
      life: randomRange(0.5, 1.4),
      size: randomRange(2, 7),
    });
  }
}

/** 星屑火花，爆发速度更快、尾迹短促。 */
export function sparkBurst(x, y, color = '#f2d492', count = 28) {
  emitRing(x, y, color, count, 2, 'spark', { speed: 240, life: 0.62, gravity: 38 });
}

/** 余烬从地面升起，用于死亡或重击反馈。 */
export function emberDrift(x, y, count = 22) {
  for (let index = 0; index < count; index += 1) {
    emitParticle(x + randomRange(-30, 30), y + randomRange(-5, 5), {
      color: index % 2 ? '#d74738' : '#ffad57',
      kind: 'ember',
      angle: randomRange(-2.2, -0.9),
      speed: randomRange(25, 82),
      gravity: -28,
      life: randomRange(0.9, 1.8),
      size: randomRange(2, 5),
    });
  }
}

/** 冰霜环绕目标向外破碎。 */
export function frostBurst(x, y, count = 26) {
  emitRing(x, y, SUIT_COLORS.Tide, count, 10, 'frost', { speed: 130, life: 0.9, gravity: 12 });
}

/** 治疗光点缓缓向上漂浮。 */
export function healingBurst(x, y, count = 20) {
  for (let index = 0; index < count; index += 1) {
    emitParticle(x + randomRange(-24, 24), y + randomRange(-12, 12), {
      color: index % 2 ? '#a8f39b' : SUIT_COLORS.Thorn,
      kind: 'heal',
      angle: randomRange(-Math.PI * 0.82, -Math.PI * 0.18),
      speed: randomRange(28, 88),
      gravity: -15,
      life: randomRange(0.65, 1.45),
      size: randomRange(2, 5),
    });
  }
}

/** 阵亡消散由暗红碎片与余烬组成。 */
export function deathBurst(x, y, color = '#d95b53') {
  burst(x, y, color, 18, 'death');
  emberDrift(x, y, 12);
  shakeScreen(5);
}

/** 胜利烟花：多段彩色环形绽放，自动限制粒子上限。 */
export function fireworks(x = 640, y = 270) {
  const colors = ['#f2d492', '#ff7048', '#83d883', '#59c9ed', '#c69aff'];
  colors.forEach((color, index) => {
    const timer = window.setTimeout(() => {
      pendingTimers.delete(timer);
      const offsetX = x + randomRange(-150, 150);
      const offsetY = y + randomRange(-90, 110);
      sparkBurst(offsetX, offsetY, color, 34);
      addFloatingText('✦', offsetX, offsetY, color, { size: 22, life: 0.8, drift: -20 });
    }, index * 170);
    pendingTimers.add(timer);
  });
}

/** 记录浮动伤害数字，负值显示治疗绿色。 */
export function damageNumber(value, x, y, healing = false) {
  addFloatingText(healing ? `+${Math.abs(value)}` : `-${Math.abs(value)}`, x, y,
    healing ? SUIT_COLORS.Thorn : '#ff706c', { size: 34, drift: -50 });
}

/** 显示独立的治疗数字。 */
export function healNumber(value, x, y) {
  addFloatingText(`+${Math.abs(value)}`, x, y, '#9af08c', { size: 32, drift: -48 });
}

/** 施加短促屏幕震动；多次事件取更强值。 */
export function shakeScreen(amount = 8) {
  shakeAmount = Math.max(shakeAmount, Math.max(0, amount));
}

/** 渲染可用作画布上下文变换的震动偏移量。 */
export function shakeOffset(time = 0) {
  if (shakeAmount <= 0) return { x: 0, y: 0 };
  return {
    x: Math.sin(time * 93) * shakeAmount,
    y: Math.cos(time * 79) * shakeAmount * 0.55,
  };
}

/** 设置短暂的中央回合横幅。 */
export function showBanner(title, subtitle = '', options = {}) {
  activeBanner = {
    title: String(title),
    subtitle: String(subtitle),
    age: 0,
    life: options.life ?? 1.8,
    color: normalizedColor(options.color, SUIT_COLORS.Neutral),
  };
}

/** 绘制呼吸式合法目标圈，不更改引擎状态。 */
export function pulseTarget(ctx, x, y, radius, time = 0, color = '#89ec9d') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.58 + Math.sin(time * 7) * 0.24;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, radius + Math.sin(time * 5) * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** 将卡牌飞行动作加入动画队列并返回稳定 ID。 */
export function queueCardFlight(card, from, to, options = {}) {
  const id = ++animationSerial;
  animations.push({
    id,
    type: 'flight',
    card,
    from: { x: from.x, y: from.y },
    to: { x: to.x, y: to.y },
    age: 0,
    duration: options.duration ?? 0.42,
    flip: Boolean(options.flip),
    complete: options.complete ?? null,
  });
  return id;
}

/** 将卡牌翻面加入动画队列。 */
export function queueCardFlip(card, x, y, options = {}) {
  const id = ++animationSerial;
  animations.push({
    id,
    type: 'flip',
    card,
    x,
    y,
    age: 0,
    duration: options.duration ?? 0.32,
    complete: options.complete ?? null,
  });
  return id;
}

/** 查询卡牌动画进度，用于主循环绘制插值。 */
export function getAnimation(id) {
  const animation = animations.find((entry) => entry.id === id);
  if (!animation) return null;
  return { ...animation, progress: Math.min(1, animation.age / animation.duration) };
}

/** 计算带抛物线弧线的卡牌飞行位置。 */
export function animateCard(from, to, progress, arcHeight = 90) {
  const t = Math.max(0, Math.min(1, progress));
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * arcHeight,
    scaleX: 0.72 + Math.abs(Math.cos(t * Math.PI)) * 0.28,
    rotation: Math.sin(t * Math.PI) * 0.08,
  };
}

function updateParticle(particle, delta) {
  particle.age += delta;
  particle.vx *= Math.pow(particle.drag, delta * 60);
  particle.vy += particle.gravity * delta;
  particle.x += particle.vx * delta;
  particle.y += particle.vy * delta;
  particle.rotation += particle.spin * delta;
}

function drawParticle(ctx, particle, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = particle.color;
  ctx.translate(particle.x, particle.y);
  ctx.rotate(particle.rotation);
  if (particle.kind === 'frost') {
    ctx.fillRect(-particle.size * 0.45, -particle.size * 2, particle.size * 0.9, particle.size * 4);
    ctx.rotate(Math.PI / 2);
    ctx.fillRect(-particle.size * 0.45, -particle.size * 2, particle.size * 0.9, particle.size * 4);
  } else if (particle.kind === 'death') {
    ctx.fillRect(-particle.size, -particle.size, particle.size * 2, particle.size * 2);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.2, particle.size * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloatingText(ctx, item) {
  const progress = item.age / item.life;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress);
  ctx.font = `900 ${item.size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = item.outline;
  ctx.fillStyle = item.color;
  const y = item.y + item.drift * progress;
  ctx.strokeText(item.value, item.x, y);
  ctx.fillText(item.value, item.x, y);
  ctx.restore();
}

function drawBanner(ctx, delta) {
  if (!activeBanner) return;
  activeBanner.age += delta;
  const progress = activeBanner.age / activeBanner.life;
  const fadeIn = Math.min(1, activeBanner.age * 4);
  const fadeOut = Math.min(1, (activeBanner.life - activeBanner.age) * 3);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
  ctx.fillStyle = 'rgba(19,16,23,0.82)';
  ctx.fillRect(0, 365, 1280, 96);
  ctx.textAlign = 'center';
  ctx.fillStyle = activeBanner.color;
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText(activeBanner.title, 640, 411);
  ctx.fillStyle = '#e5d8c5';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(activeBanner.subtitle, 640, 442);
  ctx.restore();
  if (progress >= 1) activeBanner = null;
}

function drawAnimationCard(ctx, animation) {
  const progress = Math.min(1, animation.age / animation.duration);
  const position = animation.type === 'flight'
    ? animateCard(animation.from, animation.to, progress)
    : { x: animation.x, y: animation.y, scaleX: Math.max(0.04, Math.abs(Math.cos(progress * Math.PI))) };
  const width = 92;
  const height = 128;
  ctx.save();
  ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.95;
  ctx.translate(position.x, position.y);
  ctx.rotate(position.rotation ?? 0);
  ctx.scale(position.scaleX ?? 1, 1);
  ctx.fillStyle = '#282330';
  ctx.strokeStyle = normalizedColor(animation.card?.suit ? SUIT_COLORS[animation.card.suit] : null);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2d492';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(animation.card?.name?.slice(0, 14) ?? 'ASHEN COURT', 0, 6, width - 12);
  ctx.restore();
}

/** 更新并绘制所有临时特效，不修改游戏逻辑状态。 */
export function drawEffects(ctx, delta, now = 0) {
  const step = Math.max(0, Math.min(delta, 0.05));
  for (const particle of particles) {
    updateParticle(particle, step);
    const alpha = Math.max(0, 1 - particle.age / particle.life);
    drawParticle(ctx, particle, alpha);
  }
  for (const item of floatingTexts) {
    item.age += step;
    drawFloatingText(ctx, item);
  }
  for (const animation of animations) {
    animation.age += step;
    drawAnimationCard(ctx, animation);
    if (animation.age >= animation.duration && animation.complete) {
      animation.complete(animation);
      animation.complete = null;
    }
  }
  particles.splice(0, particles.length, ...particles.filter((item) => item.age < item.life));
  floatingTexts.splice(0, floatingTexts.length, ...floatingTexts.filter((item) => item.age < item.life));
  for (let index = animations.length - 1; index >= 0; index -= 1) {
    if (animations[index].age >= animations[index].duration) animations.splice(index, 1);
  }
  shakeAmount = Math.max(0, shakeAmount - step * 24);
  drawBanner(ctx, step);
  return { shake: shakeOffset(now), animations: animations.length };
}

/** 返回当前震动强度，供绘制桌面前设置变换。 */
export function currentShake() {
  return shakeAmount;
}

/** 返回特效系统快照，供无浏览器逻辑测试查看。 */
export function effectCounts() {
  return { particles: particles.length, labels: floatingTexts.length, animations: animations.length };
}

/** 清空临时状态，进入新局或重试时调用。 */
export function clearEffects() {
  particles.length = 0;
  floatingTexts.length = 0;
  animations.length = 0;
  if (typeof window !== 'undefined') {
    for (const timer of pendingTimers) window.clearTimeout(timer);
  }
  pendingTimers.clear();
  activeBanner = null;
  shakeAmount = 0;
}
