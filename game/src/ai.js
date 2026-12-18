import { DIFFICULTIES, MAX_BOARD, PERSONALITIES } from './config.js';
import { cardById } from './cards.js';
import { Random } from './random.js';
import { cloneState, createGame } from './state.js';
import {
  endTurn, legalAttackTargets, playCard, resolveAttack, useHeroSkill,
} from './rules.js';

/** 暴露难度与性格组合参数，兼容现有调用端。 */
export const AI_PROFILES = Object.fromEntries(Object.entries(DIFFICULTIES).map(([difficulty, settings]) => [
  difficulty,
  Object.fromEntries(Object.entries(PERSONALITIES).map(([personality, weights]) => [
    personality,
    { ...settings, ...weights },
  ])),
]));

/** 评估血量、护甲、场面、手牌、费用与潜在斩杀线。 */
export function evaluateBoard(state, side = state.active, personality = 'tactician') {
  const own = state.players[side];
  const foe = state.players[1 - side];
  const weights = PERSONALITIES[personality] ?? PERSONALITIES.tactician;
  const unitsValue = (units, perspective) => units.reduce((score, unit, index) => {
    const guardValue = unit.keywords.includes('Guard') ? 2.4 * weights.defense : 0;
    const wardValue = unit.shield ? 1.5 : 0;
    const positionValue = adjacentThreat(units, index) * 0.4;
    const readyValue = unit.attackReady ? unit.attack * 0.7 : 0;
    return score + unit.attack * 1.1 + unit.health * 0.75 + guardValue + wardValue + positionValue + readyValue + (perspective ? 0 : 0);
  }, 0);
  const ownBoard = unitsValue(own.board, true);
  const enemyBoard = unitsValue(foe.board, false);
  const handValue = own.hand.reduce((sum, id) => sum + Math.min(3, cardById(id)?.cost ?? 0) * 0.22, 0);
  const threat = Math.max(0, own.board.reduce((sum, unit) => sum + (unit.attackReady ? unit.attack : 0), 0) - foe.life);
  return (own.life - foe.life) * 0.8 + (own.armor - foe.armor) * 0.4
    + (ownBoard - enemyBoard * weights.trade) + handValue + own.mana * 0.12 + threat * weights.face;
}

/** 为相邻单位数值加权，衡量站位配合。 */
export function adjacentThreat(board, index) {
  let value = 0;
  if (board[index - 1]) value += board[index - 1].attack;
  if (board[index + 1]) value += board[index + 1].attack;
  return value;
}

/** 列举可执行的出牌、攻击与英雄技能候选动作。 */
export function enumerateActions(state, side = state.active) {
  const player = state.players[side];
  const actions = [];
  player.hand.forEach((id, handIndex) => {
    const card = cardById(id);
    if (card && card.cost <= player.mana && (card.type !== 'unit' || player.board.length < MAX_BOARD)) {
      actions.push({ type: 'play', handIndex, target: null });
      if (['enemy', 'enemyHero', 'any'].includes(card.target)) {
        actions.push({ type: 'play', handIndex, target: { hero: true, side: 1 - side } });
      }
      if (['ally', 'allyHero', 'any'].includes(card.target)) {
        actions.push({ type: 'play', handIndex, target: { hero: true, side } });
      }
      if (['enemy', 'enemyUnit', 'any'].includes(card.target)) {
        state.players[1 - side].board.forEach((target) => actions.push({ type: 'play', handIndex, target }));
      }
      if (['ally', 'allyUnit', 'any'].includes(card.target)) {
        player.board.forEach((target) => actions.push({ type: 'play', handIndex, target }));
      }
    }
  });
  for (const attacker of player.board.filter((unit) => unit.attackReady && !unit.frozen)) {
    for (const target of legalAttackTargets(state, side, attacker)) actions.push({ type: 'attack', attacker, target });
  }
  if (!player.skillUsed && player.mana >= 2) actions.push({ type: 'skill', target: null });
  return actions;
}

/** 对候选动作进行隔离模拟并用局面变化打分。 */
export function scoreAction(state, side, action, personality = 'tactician') {
  const simulation = cloneState(state);
  const before = evaluateBoard(simulation, side, personality);
  const result = applyAction(simulation, side, action);
  if (!result) return -Infinity;
  const after = evaluateBoard(simulation, side, personality);
  return after - before + (simulation.winner === side ? 10000 : 0) - (simulation.winner === 1 - side ? 10000 : 0);
}

/** 将动作分派给具体引擎操作。 */
export function applyAction(state, side, action) {
  const target = remapTarget(state, action.target);
  if (action.type === 'play') return playCard(state, side, action.handIndex, target);
  if (action.type === 'attack') {
    const attacker = state.players[side].board.find((unit) => unit.id === action.attacker.id);
    return resolveAttack(state, side, attacker, target);
  }
  if (action.type === 'skill') return useHeroSkill(state, side, target);
  return false;
}

/** 将候选动作中的旧状态引用映射到模拟副本内的对象。 */
export function remapTarget(state, target) {
  if (!target || target.hero) return target;
  return state.players.flatMap((player) => player.board).find((unit) => unit.id === target.id) ?? null;
}

/** 按难度错误率与性格评分，贪心执行完整回合并保证终止。 */
export function planAiTurn(state, side = state.active, difficulty = 'normal', personality = 'tactician') {
  const settings = AI_PROFILES[difficulty]?.[personality] ?? AI_PROFILES.normal.tactician;
  const random = new Random(`${state.seed}:${state.turn}:${side}:${difficulty}:${personality}`);
  let actionCount = 0;
  const actionLimit = state.players[side].hand.length + MAX_BOARD + 3;
  while (!state.winner && actionCount < actionLimit) {
    const actions = enumerateActions(state, side);
    if (!actions.length) break;
    const ranked = actions.map((action) => ({
      action,
      value: scoreAction(state, side, action, personality) + random.range(-settings.scoreNoise, settings.scoreNoise),
    })).sort((left, right) => right.value - left.value);
    const chosen = difficulty === 'easy' && random.chance(settings.mistakeChance)
      ? ranked.at(-1).action
      : ranked[0].action;
    if (!applyAction(state, side, chosen)) break;
    actionCount += 1;
  }
  if (!state.winner) endTurn(state);
  return state;
}

/** 递归搜索有限深度的直接斩杀动作序列。 */
export function findLethal(state, side = state.active, depth = 4) {
  if (state.players[1 - side].life <= 0 || state.winner === side) return [];
  if (depth <= 0) return null;
  const actions = enumerateActions(state, side);
  for (const action of actions) {
    const next = cloneState(state);
    if (!applyAction(next, side, action)) continue;
    if (next.players[1 - side].life <= 0 || next.winner === side) return [describeAction(action)];
    const continuation = findLethal(next, side, depth - 1);
    if (continuation) return [describeAction(action), ...continuation];
  }
  return null;
}

/** 将动作压缩成稳定的斩杀提示记录。 */
export function describeAction(action) {
  if (action.type === 'play') return `play:${action.handIndex}`;
  if (action.type === 'attack') return `attack:${action.attacker.id}`;
  return action.type;
}

/** 评估手牌中每张牌的可用价值和费用效率。 */
export function evaluateHand(state, side = state.active) {
  const player = state.players[side];
  return player.hand.map((id) => {
    const card = cardById(id);
    if (!card) return { id, value: 0, playable: false };
    const affordability = card.cost <= player.mana;
    const room = card.type !== 'unit' || player.board.length < MAX_BOARD;
    const body = (card.atk ?? card.attack ?? 0) + (card.hp ?? card.health ?? 0);
    const textValue = card.keywords.length * 1.1 + (card.effect ? 1.4 : 0);
    return {
      id,
      value: Number(((body + textValue) / Math.max(1, card.cost)).toFixed(2)),
      playable: affordability && room,
    };
  });
}

/** 评估随从对敌方场面的交换威胁。 */
export function evaluateTrades(state, side = state.active) {
  const own = state.players[side].board;
  const enemy = state.players[1 - side].board;
  return own.map((attacker) => {
    const possible = enemy.map((target) => ({
      target: target.id,
      survives: attacker.health > target.attack,
      kills: attacker.attack >= target.health || attacker.keywords.includes('Venom'),
      value: target.attack + target.health,
    }));
    return { attacker: attacker.id, options: possible };
  });
}

/** 估计当前场面在守护限制下的本回合直接斩杀伤害。 */
export function estimateLethalDamage(state, side = state.active) {
  const own = state.players[side];
  const foe = state.players[1 - side];
  const guards = foe.board.filter((unit) => unit.keywords.includes('Guard'));
  const faceUnits = guards.length ? [] : own.board;
  const unitDamage = faceUnits
    .filter((unit) => unit.attackReady && !unit.frozen)
    .reduce((total, unit) => total + unit.attack, 0);
  const directCards = own.hand.reduce((total, id) => {
    const card = cardById(id);
    if (!card || card.cost > own.mana || card.effect !== 'damage') return total;
    return total + (card.amount ?? card.attack ?? 0);
  }, 0);
  return { damage: unitDamage + directCards, lethal: unitDamage + directCards >= foe.life };
}

/** 综合目标生命、守护、防御关键词与威胁排列目标优先级。 */
export function targetPriority(target, personality = 'tactician') {
  const weights = PERSONALITIES[personality] ?? PERSONALITIES.tactician;
  if (target.hero) return weights.face * 2;
  const guardScore = target.keywords.includes('Guard') ? 5 * weights.defense : 0;
  const venomScore = target.keywords.includes('Venom') ? 2 : 0;
  const wardPenalty = target.shield ? -1.5 : 0;
  const threatScore = target.attack * weights.trade;
  const fragileBonus = target.health <= 2 ? 1 : 0;
  return guardScore + venomScore + wardPenalty + threatScore + fragileBonus;
}

/** 选择攻击者最适合处理的目标，优先解除守护与高威胁单位。 */
export function chooseAttackTarget(state, side, attacker, personality = 'tactician') {
  const targets = legalAttackTargets(state, side, attacker);
  return [...targets].sort((left, right) => targetPriority(right, personality) - targetPriority(left, personality))[0] ?? null;
}

/** 计算动作执行后对己方局面的真实净收益。 */
export function evaluateActionDelta(state, side, action, personality = 'tactician') {
  const simulation = cloneState(state);
  const previous = evaluateBoard(simulation, side, personality);
  if (!applyAction(simulation, side, action)) return -Infinity;
  const current = evaluateBoard(simulation, side, personality);
  const won = simulation.winner === side ? 10000 : 0;
  const lost = simulation.winner === 1 - side ? 10000 : 0;
  return current - previous + won - lost;
}

/** 依难度扰动排序，困难模式保持确定最优选择。 */
export function rankActions(state, side, actions, difficulty = 'normal', personality = 'tactician', seed = 1) {
  const settings = AI_PROFILES[difficulty]?.[personality] ?? AI_PROFILES.normal.tactician;
  const random = new Random(seed);
  return actions.map((action) => ({
    action,
    score: evaluateActionDelta(state, side, action, personality)
      + random.range(-settings.scoreNoise, settings.scoreNoise),
  })).sort((first, second) => second.score - first.score);
}

/** 模拟单个动作并返回独立状态，拒绝操作则返回空值。 */
export function simulateAction(state, side, action) {
  const simulation = cloneState(state);
  if (!applyAction(simulation, side, action)) return null;
  return simulation;
}

/** 逐层枚举对局动作并在深度边界内挑选最大收益路线。 */
export function searchTurn(state, side = state.active, depth = 2, personality = 'tactician') {
  if (depth <= 0 || state.winner !== null) return { score: evaluateBoard(state, side, personality), line: [] };
  const actions = enumerateActions(state, side);
  if (!actions.length) return { score: evaluateBoard(state, side, personality), line: [] };
  let best = { score: -Infinity, line: [] };
  for (const action of actions) {
    const next = simulateAction(state, side, action);
    if (!next) continue;
    const continuation = searchTurn(next, side, depth - 1, personality);
    const immediate = evaluateBoard(next, side, personality) - evaluateBoard(state, side, personality);
    const score = immediate + continuation.score * 0.35;
    if (score > best.score) best = { score, line: [describeAction(action), ...continuation.line] };
  }
  return best;
}

/** 计算攻击后双方存活情况，评估交换是否值得。 */
export function evaluateCombat(state, side, attacker, target, personality = 'tactician') {
  const simulation = cloneState(state);
  const ownAttacker = simulation.players[side].board.find((unit) => unit.id === attacker.id);
  const enemyTarget = target.hero
    ? { hero: true, side: target.side }
    : simulation.players[1 - side].board.find((unit) => unit.id === target.id);
  if (!ownAttacker || !enemyTarget || !resolveAttack(simulation, side, ownAttacker, enemyTarget)) return -Infinity;
  return evaluateBoard(simulation, side, personality) - evaluateBoard(state, side, personality);
}

/** 估计一张卡对当前场面的即时解场价值。 */
export function removalValue(card, enemy) {
  if (!card || !enemy) return 0;
  const damage = card.amount ?? card.attack ?? 0;
  if (card.effect === 'destroy') return enemy.health + enemy.attack;
  if (card.effect === 'silence') return enemy.keywords.length * 1.6 + (enemy.keywords.includes('Guard') ? 3 : 0);
  if (card.effect === 'freeze') return enemy.attack * 0.8;
  if (card.effect === 'damage' && damage >= enemy.health) return enemy.attack + enemy.health;
  return Math.min(damage, enemy.health) * 0.5;
}

/** 生成易于日志显示的当前 AI 决策解释。 */
export function explainDecision(state, side, action, personality = 'tactician') {
  const score = evaluateActionDelta(state, side, action, personality);
  if (action.type === 'play') return `Play hand card ${action.handIndex} (value ${score.toFixed(1)}).`;
  if (action.type === 'attack') return `Attack ${action.target.hero ? 'the enemy hero' : action.target.name} (value ${score.toFixed(1)}).`;
  return `Use the hero skill (value ${score.toFixed(1)}).`;
}

/** 返回本回合双方立即可见的致胜与防守威胁。 */
export function tacticalSummary(state, side = state.active) {
  const ownLethal = estimateLethalDamage(state, side);
  const enemyLethal = estimateLethalDamage(state, 1 - side);
  const trades = evaluateTrades(state, side);
  return {
    ownLethal,
    enemyLethal,
    favorableTrades: trades.flatMap((trade) => trade.options.filter((option) => option.kills && option.survives)),
  };
}

/** 枚举英雄技能可选目标以供 AI 评估治疗或护盾收益。 */
export function skillCandidates(state, side = state.active) {
  const player = state.players[side];
  if (player.skillUsed || player.mana < 2) return [];
  return [{ type: 'skill', target: null }, ...player.board.map((target) => ({ type: 'skill', target }))];
}

/** 在指定牌局状态中批量计算所有候选动作的收益。 */
export function scoreCandidates(state, side, actions, personality = 'tactician') {
  return actions.map((action) => ({
    action,
    score: scoreAction(state, side, action, personality),
  }));
}

/** 规范化配置并返回易于呈现的 AI 个性摘要。 */
export function describeAiProfile(difficulty, personality) {
  const profile = AI_PROFILES[difficulty]?.[personality] ?? AI_PROFILES.normal.tactician;
  return {
    difficulty,
    personality,
    lookahead: profile.lookahead,
    mistakeChance: profile.mistakeChance,
    facePreference: profile.face,
    tradePreference: profile.trade,
  };
}

/** 从全部候选中返回最高分动作及其分数。 */
export function findBestAction(state, side = state.active, personality = 'tactician') {
  const ranked = rankActions(state, side, enumerateActions(state, side), 'hard', personality);
  return ranked[0] ?? null;
}

/** 以双方 AI 交替推进整局，达到回合上限时按生命判定结果。 */
export function simulateGame(seed = 1, settings = {}) {
  const state = createGame(settings.champion ?? 0, 'AI Duel', seed);
  let iterations = 0;
  while (state.winner === null && iterations < (settings.maxTurns ?? 200)) {
    const side = state.active;
    const player = state.players[side];
    player.maxMana = Math.min(10, player.maxMana + 1);
    player.mana = player.maxMana;
    player.board.forEach((unit) => { unit.attackReady = true; unit.frozen = false; });
    planAiTurn(state, side, settings.difficulty ?? 'normal', settings.personality ?? 'tactician');
    iterations += 1;
  }
  if (state.winner === null) {
    state.winner = state.players[0].life >= state.players[1].life ? 0 : 1;
    state.phase = 'result';
  }
  return { state, iterations, winner: state.winner };
}
