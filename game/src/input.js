/** 画布输入适配：坐标映射、命中优先级、悬停与键盘语义。 */

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 800;
const POINTER_MOVE_THRESHOLD = 1.5;
const INTERACTIVE_KEYS = new Set([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

function pointInside(hit, point) {
  return point.x >= hit.x
    && point.x <= hit.x + hit.w
    && point.y >= hit.y
    && point.y <= hit.y + hit.h;
}

function hitPriority(hit) {
  if (Number.isFinite(hit.priority)) return hit.priority;
  if (hit.layer === 'modal') return 100;
  if (hit.layer === 'target') return 80;
  if (hit.layer === 'button') return 60;
  if (hit.card) return 40;
  return 10;
}

function sameHit(first, second) {
  if (first === second) return true;
  if (!first || !second) return false;
  if (first.id !== undefined && second.id !== undefined) return first.id === second.id;
  if (first.card?.id && second.card?.id) return first.card.id === second.card.id;
  if (first.target?.id && second.target?.id) return first.target.id === second.target.id;
  return first.x === second.x
    && first.y === second.y
    && first.w === second.w
    && first.h === second.h
    && first.layer === second.layer;
}

function dispatchPointerCallback(callback, hit, event, point) {
  if (typeof callback !== 'function') return undefined;
  return callback(hit, event, point);
}

function normalizedKey(key) {
  return String(key ?? '').toLowerCase();
}

function isEditableTarget(target) {
  if (!target) return false;
  const tag = target.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable === true;
}

function pointerIdentifier(hit) {
  return hit?.id ?? hit?.action ?? hit ?? null;
}

/** 将屏幕 CSS 坐标映射到逻辑画布，兼容非等比尺寸与边框。 */
export function canvasPoint(canvas, event, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return { x: 0, y: 0, inside: false };
  const x = (event.clientX - bounds.left) * width / bounds.width;
  const y = (event.clientY - bounds.top) * height / bounds.height;
  return {
    x,
    y,
    inside: x >= 0 && x <= width && y >= 0 && y <= height,
    normalizedX: x / width,
    normalizedY: y / height,
  };
}

/** 在重叠区域优先返回更高交互层的命中框。 */
export function hitTest(hits, point) {
  let selected = null;
  let selectedPriority = -Infinity;
  for (const hit of hits ?? []) {
    if (!hit || !pointInside(hit, point)) continue;
    const priority = hitPriority(hit);
    if (priority >= selectedPriority) {
      selected = hit;
      selectedPriority = priority;
    }
  }
  return selected;
}

/** 为命中列表添加带语义 ID 的可交互矩形。 */
export function addHitbox(hits, id, x, y, w, h, action, options = {}) {
  const hit = {
    id,
    x,
    y,
    w,
    h,
    action,
    priority: options.priority ?? 0,
    layer: options.layer ?? 'default',
    data: options.data ?? null,
  };
  hits.push(hit);
  return hit;
}

/** 删除某类命中框，便于战斗界面刷新临时目标。 */
export function removeHitboxes(hits, predicate) {
  let removed = 0;
  for (let index = hits.length - 1; index >= 0; index -= 1) {
    if (!predicate(hits[index])) continue;
    hits.splice(index, 1);
    removed += 1;
  }
  return removed;
}

/** 对画布添加完整鼠标/触屏事件并维护悬停状态。 */
export function bindPointer(canvas, getHits, activate, hover = () => {}, options = {}) {
  let previousHit = null;
  let previousPoint = null;
  let capturedPointer = null;
  const onEnter = options.onEnter ?? (() => {});
  const onLeave = options.onLeave ?? (() => {});
  const onDown = options.onDown ?? (() => {});
  const onUp = options.onUp ?? (() => {});
  const onCancel = options.onCancel ?? (() => {});

  const resolveHit = (event) => {
    const point = canvasPoint(canvas, event);
    const hit = point.inside ? hitTest(getHits(), point) : null;
    return { point, hit };
  };

  const updateHover = (event) => {
    const { point, hit } = resolveHit(event);
    const moved = !previousPoint
      || Math.abs(previousPoint.x - point.x) >= POINTER_MOVE_THRESHOLD
      || Math.abs(previousPoint.y - point.y) >= POINTER_MOVE_THRESHOLD;
    if (!sameHit(previousHit, hit)) {
      if (previousHit) onLeave(previousHit, event, point);
      if (hit) onEnter(hit, event, point);
      hover(hit, previousHit, event, point);
      previousHit = hit;
    } else if (moved && options.continuousHover) {
      hover(hit, previousHit, event, point);
    }
    previousPoint = point;
    canvas.style.cursor = hit ? (hit.cursor ?? 'pointer') : (options.defaultCursor ?? 'default');
  };

  const onPointerMove = (event) => {
    updateHover(event);
    if (capturedPointer === event.pointerId) {
      const { point, hit } = resolveHit(event);
      options.onDrag?.(hit, event, point);
    }
  };

  const onPointerDown = (event) => {
    if (event.button !== 0 && event.pointerType !== 'touch') return;
    const { point, hit } = resolveHit(event);
    if (!hit) return;
    capturedPointer = event.pointerId;
    canvas.setPointerCapture?.(event.pointerId);
    onDown(hit, event, point);
    if (options.activateOn === 'down') dispatchPointerCallback(activate, hit, event, point);
  };

  const onPointerUp = (event) => {
    if (capturedPointer !== event.pointerId) return;
    const { point, hit } = resolveHit(event);
    onUp(hit, event, point);
    if (options.activateOn !== 'down' && hit && sameHit(hit, previousHit)) {
      dispatchPointerCallback(activate, hit, event, point);
    }
    capturedPointer = null;
  };

  const onPointerCancel = (event) => {
    if (capturedPointer !== event.pointerId) return;
    capturedPointer = null;
    onCancel(previousHit, event);
  };

  const onPointerLeave = (event) => {
    if (capturedPointer !== null) return;
    const departedHit = previousHit;
    const departedPoint = previousPoint;
    if (departedHit) onLeave(departedHit, event, departedPoint);
    previousHit = null;
    previousPoint = null;
    canvas.style.cursor = options.defaultCursor ?? 'default';
    hover(null, departedHit, event, departedPoint);
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);

  return () => {
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.style.cursor = options.defaultCursor ?? 'default';
  };
}

/** 绑定键盘并在快捷键触发前阻止浏览器滚动。 */
export function bindKeyboard(handler, options = {}) {
  const target = options.target ?? (typeof window === 'undefined' ? null : window);
  if (!target) return () => {};
  const ignored = new Set(options.ignoredKeys ?? []);
  const onKeyDown = (event) => {
    if (isEditableTarget(event.target)) return;
    const key = normalizedKey(event.key);
    if (ignored.has(key)) return;
    if (INTERACTIVE_KEYS.has(key)) event.preventDefault();
    const number = /^[1-8]$/.test(key) ? Number(key) : null;
    handler({
      key,
      code: event.code,
      number,
      repeat: event.repeat,
      original: event,
      modifiers: {
        alt: event.altKey,
        ctrl: event.ctrlKey,
        meta: event.metaKey,
        shift: event.shiftKey,
      },
    });
  };
  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}

/** 判断键盘事件是否为确认或激活操作。 */
export function isConfirmKey(key) {
  return normalizedKey(key) === 'enter' || normalizedKey(key) === ' ';
}

/** 判断取消键；Escape 用于关闭目标选择与返回上一级。 */
export function isCancelKey(key) {
  return normalizedKey(key) === 'escape';
}

/** 判断结束回合快捷键。 */
export function isEndTurnKey(key) {
  return normalizedKey(key) === ' ';
}

/** 判断静音快捷键。 */
export function isMuteKey(key) {
  return normalizedKey(key) === 'm';
}

/** 判断数字选牌快捷键，返回从零开始的手牌索引。 */
export function cardIndexFromKey(key, handSize = 8) {
  const normalized = normalizedKey(key);
  if (!/^[1-8]$/.test(normalized)) return null;
  const index = Number(normalized) - 1;
  return index < handSize ? index : null;
}

/** 将物理键名翻译为稳定的游戏动作类型。 */
export function keyboardAction(key) {
  const normalized = normalizedKey(key);
  if (isEndTurnKey(normalized)) return 'end-turn';
  if (isCancelKey(normalized)) return 'cancel';
  if (isMuteKey(normalized)) return 'mute';
  if (normalized === 'enter') return 'confirm';
  if (/^[1-8]$/.test(normalized)) return 'select-card';
  return null;
}

/** 供屏幕阅读器/调试工具使用的标准化命中信息。 */
export function describeHit(hit) {
  if (!hit) return null;
  return {
    id: hit.id ?? null,
    label: hit.label ?? hit.card?.name ?? hit.unit?.name ?? 'Interactive area',
    layer: hit.layer ?? 'default',
    bounds: { x: hit.x, y: hit.y, width: hit.w, height: hit.h },
  };
}

/** 用于悬停命中框的纯几何测试。 */
export function containsPoint(hit, x, y) {
  return pointInside(hit, { x, y });
}

/** 判断两个命中框是否代表同一交互目标。 */
export function isSameHit(first, second) {
  return sameHit(first, second);
}

/** 读取最近一次命中目标的可序列化标识。 */
export function hitIdentity(hit) {
  return pointerIdentifier(hit);
}
