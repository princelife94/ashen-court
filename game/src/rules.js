import {
  COMBO_ATTACK_BONUS, HERO_SKILL_COST, MAX_BOARD,
  MAX_HAND, MAX_MANA, THORNS_DAMAGE,
} from './config.js';
import { cardById } from './cards.js';

/** 记录规则结算造成的实际伤害统计，供结果页展示。 */
function recordDamage(state, amount) {
  const dealt = Math.max(0, Math.floor(amount ?? 0));
  state.totalDamage = (state.totalDamage ?? state.damage ?? 0) + dealt;
  state.maximumDamage = Math.max(state.maximumDamage ?? 0, dealt);
  state.damage = state.totalDamage;
  return dealt;
}
import { CHAMPIONS } from './champions.js';
import { cardCost, checkWinner, damageHero, drawFromDeck, healHero, logEvent } from './state.js';
export { checkWinner, damageHero } from './state.js';

/** 兼容调用端的抽牌接口，返回新抽到的卡牌 ID。 */
export function drawCard(state, side = state.active, count = 1) {
  return drawFromDeck(state, side, count);
}

/** 构造召唤物的纯数据实例，默认本回合不能攻击。 */
export function createUnit(card, owner, state, extra = {}) {
  const attack = card.attack ?? card.atk ?? 0;
  const health = card.health ?? card.hp ?? 1;
  return {
    id: `${owner}-${card.id}-${state.turn}-${state.players[owner].board.length}`,
    cardId: card.id,
    name: card.name,
    suit: card.suit,
    owner,
    attack,
    health,
    maxHealth: health,
    keywords: [...(card.keywords ?? [])],
    attackReady: (card.keywords ?? []).includes('Swift'),
    summoned: true,
    frozen: false,
    shield: (card.keywords ?? []).includes('Ward'),
    silenced: false,
    ...extra,
  };
}

/** 返回合法施法目标；未指定目标时，非指定目标效果可正常施放。 */
export function legalPlayTargets(state, side, card) {
  const own = state.players[side];
  const foe = state.players[1 - side];
  const targets = [];
  if (['enemy', 'enemyHero', 'any'].includes(card.target)) targets.push({ hero: true, side: 1 - side });
  if (['ally', 'allyHero', 'any'].includes(card.target)) targets.push({ hero: true, side });
  if (['ally', 'allyUnit', 'any'].includes(card.target)) targets.push(...own.board);
  if (['enemy', 'enemyUnit', 'any'].includes(card.target)) targets.push(...foe.board);
  return targets;
}

/** 为不传目标的旧调用端挑选语义匹配的默认目标。 */
export function defaultCardTarget(state, side, card) {
  const targets = legalPlayTargets(state, side, card);
  if (!targets.length) return null;
  if (card.target === 'enemy' || card.target === 'enemyHero') return targets.find((target) => target.hero && target.side === 1 - side) ?? null;
  if (card.target === 'ally' || card.target === 'allyHero') return targets.find((target) => target.hero && target.side === side) ?? null;
  return targets[0];
}

/** 验证出牌资源、手牌索引、场面容量与指定目标。 */
export function canPlayCard(state, side, handIndex, target = null) {
  const player = state.players[side];
  const id = player.hand[handIndex];
  const card = cardById(id);
  if (!card || player.mana < cardCost(card, player)) return false;
  if (card.type === 'unit' && player.board.length >= MAX_BOARD) return false;
  if (card.target) {
    const legalTargets = legalPlayTargets(state, side, card);
    const candidate = target ?? defaultCardTarget(state, side, card);
    if (!candidate || !legalTargets.some((legal) => legal === candidate || (legal.hero && candidate.hero && legal.side === candidate.side))) return false;
  }
  return true;
}

/** 打出手牌并处理连击、战吼、站位及死亡结算。 */
export function playCard(state, side, handIndex, target = null, position = null) {
  if (state.winner !== null || !canPlayCard(state, side, handIndex, target)) return false;
  const player = state.players[side];
  const card = cardById(player.hand[handIndex]);
  const resolvedTarget = target ?? defaultCardTarget(state, side, card);
  const combo = state.cardsPlayedThisTurn > 0;
  state.cardsPlayed = (state.cardsPlayed ?? 0) + 1;
  player.mana -= cardCost(card, player);
  player.hand.splice(handIndex, 1);
  state.cardsPlayedThisTurn += 1;
  if (card.type === 'unit') {
    state.minionsSummoned = (state.minionsSummoned ?? 0) + 1;
    const unit = createUnit(card, side, state);
    if (combo && unit.keywords.includes('Combo')) unit.attack += COMBO_ATTACK_BONUS;
    const insertion = position === null ? player.board.length : Math.max(0, Math.min(player.board.length, position));
    player.board.splice(insertion, 0, unit);
    triggerKeyword(state, side, unit, 'Rally');
    if (unit.keywords.includes('Battlecry') || card.effect) resolveEffect(state, side, card.effect, resolvedTarget ?? defaultEffectTarget(state, side, card.effect), card, unit);
  } else {
    state.spellsCast = (state.spellsCast ?? 0) + 1;
    resolveEffect(state, side, card.effect, resolvedTarget ?? defaultEffectTarget(state, side, card.effect), card, null);
  }
  logEvent(state, `${side === 0 ? 'You' : 'Enemy'} played ${card.name}.`);
  resolveDeaths(state, side);
  checkWinner(state);
  return true;
}

/** 统一解析卡牌与英雄技能使用的效果原语。 */
export function resolveEffect(state, side, primitive, target, source = {}, sourceUnit = null) {
  const amount = source.amount ?? source.value ?? source.cost ?? 1;
  const own = state.players[side];
  const foe = state.players[1 - side];
  const targetUnit = target && !target.hero ? target : null;
  const targetPlayer = target?.hero ? state.players[target.side ?? (primitive.includes('enemy') ? 1 - side : side)] : null;
  switch (primitive) {
    case 'damage':
    case 'damageEnemy':
      if (targetUnit) damageUnit(state, targetUnit.owner ?? 1 - side, targetUnit, amount);
      else recordDamage(state, damageHero(targetPlayer ?? foe, amount));
      break;
    case 'splitDamage':
      splitDamage(state, 1 - side, amount, source.count ?? 3);
      break;
    case 'heal':
      if (targetUnit) targetUnit.health = Math.min(targetUnit.maxHealth, targetUnit.health + amount);
      else healHero(targetPlayer ?? own, amount);
      break;
    case 'draw':
      drawFromDeck(state, side, source.count ?? 1);
      break;
    case 'armor':
      own.armor += amount;
      break;
    case 'summon':
      summonToken(state, side, source.tokenId ?? 'token-squire', source.count ?? 1);
      break;
    case 'buff':
      applyBuff(targetUnit ?? sourceUnit ?? own.board.at(-1), source.attack ?? 1, source.health ?? 0);
      break;
    case 'buffAll':
      own.board.forEach((unit) => applyBuff(unit, source.attack ?? 1, source.health ?? 0));
      break;
    case 'freeze':
      if (targetUnit) targetUnit.frozen = true;
      else foe.board.forEach((unit) => { unit.frozen = true; });
      break;
    case 'bounce':
      if (targetUnit) bounceUnit(state, targetUnit.owner ?? 1 - side, targetUnit);
      break;
    case 'silence':
      if (targetUnit) silenceUnit(targetUnit);
      else foe.board.forEach(silenceUnit);
      break;
    case 'destroy':
      if (targetUnit) targetUnit.health = 0;
      break;
    case 'clear':
      foe.board.forEach((unit) => { unit.health = 0; });
      break;
    case 'mana':
      own.mana = Math.min(own.maxMana, own.mana + amount);
      break;
    case 'discount':
      own.discount = (own.discount ?? 0) + amount;
      break;
    case 'ward':
      if (targetUnit) targetUnit.shield = true;
      else if (sourceUnit) sourceUnit.shield = true;
      else if (targetPlayer) targetPlayer.armor += amount;
      break;
    case 'drain':
      recordDamage(state, damageHero(foe, amount));
      healHero(own, amount);
      break;
    case 'split':
      resolveSplitEffect(state, side, source, amount);
      break;
    case 'healAll':
      healAllCharacters(state, side, amount);
      break;
    case 'armorAll':
      grantArmorToBoth(state, side, amount);
      break;
    case 'grantKeyword':
      if (targetUnit && source.keyword) grantKeyword(targetUnit, source.keyword);
      break;
    case 'attackBuff':
      grantAttackBuff(own.board, source.attack ?? amount);
      break;
    case 'healthBuff':
      grantHealthBuff(own.board, source.health ?? amount);
      break;
    case 'damageAll':
      damageAllEnemies(state, side, amount);
      break;
    case 'damageRandom':
      damageRandomEnemies(state, side, amount, source.count ?? 1);
      break;
    case 'destroyAll':
      destroyAllEnemies(state, side);
      break;
    case 'returnAll':
      returnAllEnemies(state, side);
      break;
    case 'drawDiscard':
      drawAndDiscard(state, side, source.count ?? 1);
      break;
    case 'refresh':
      refreshFriendlyUnits(own.board);
      break;
    case 'debuff':
      debuffUnit(targetUnit, source.attack ?? amount, source.health ?? amount);
      break;
    case 'copy':
      copyUnit(state, side, targetUnit);
      break;
    case 'steal':
      stealUnit(state, side, targetUnit);
      break;
    case 'transform':
      transformUnit(state, targetUnit, source.tokenId ?? 'token-squire');
      break;
    case 'reposition':
      repositionUnit(own.board, sourceUnit ?? targetUnit, source.position ?? 0);
      break;
    case 'setHealth':
      if (targetUnit) setUnitHealth(targetUnit, amount);
      break;
    case 'execute':
      if (targetUnit && targetUnit.health <= (source.threshold ?? 2)) targetUnit.health = 0;
      break;
    case 'charge':
      if (targetUnit) targetUnit.attackReady = true;
      break;
    case 'drawIf':
      if (source.condition === 'combo' && state.cardsPlayedThisTurn > 1) drawFromDeck(state, side, amount);
      break;
    default:
      break;
  }
  checkWinner(state);
}

/** 按效果方向选择未显式指定的默认英雄目标。 */
export function defaultEffectTarget(state, side, primitive) {
  if (['damage', 'damageEnemy', 'drain'].includes(primitive)) return { hero: true, side: 1 - side };
  if (['heal', 'armor', 'draw', 'ward'].includes(primitive)) return { hero: true, side };
  return null;
}

/** 将伤害分配到多个随机存活单位，余量可打到敌方英雄。 */
export function splitDamage(state, side, amount, count = 3) {
  const enemy = state.players[side];
  for (let hit = 0; hit < count; hit += 1) {
    const target = enemy.board.find((unit) => unit.health > 0);
    if (target) damageUnit(state, side, target, amount);
    else recordDamage(state, damageHero(enemy, amount));
  }
}

/** 将一项复合效果按顺序执行，确保每步后的死亡状态已稳定。 */
export function resolveEffectSequence(state, side, effects, target = null, source = {}) {
  const results = [];
  for (const effect of effects) {
    if (!effect || !effect.primitive) continue;
    resolveEffect(state, side, effect.primitive, target, { ...source, ...effect });
    resolveDeaths(state, side);
    checkWinner(state);
    results.push({ primitive: effect.primitive, winner: state.winner });
    if (state.winner !== null) break;
  }
  return results;
}

/** 将分裂伤害平均分配给敌方随从及英雄。 */
export function resolveSplitEffect(state, side, source, amount) {
  const count = Math.max(1, source.count ?? 3);
  for (let hit = 0; hit < count; hit += 1) {
    const living = state.players[1 - side].board.filter((unit) => unit.health > 0);
    const target = living[hit % Math.max(1, living.length)];
    if (target) damageUnit(state, 1 - side, target, amount);
    else recordDamage(state, damageHero(state.players[1 - side], amount));
  }
}

/** 治疗指定一方的英雄与场上全部随从。 */
export function healAllCharacters(state, side, amount) {
  const player = state.players[side];
  const heroGain = Math.min(amount, 30 - player.life);
  player.life += Math.max(0, heroGain);
  for (const unit of player.board) {
    unit.health = Math.min(unit.maxHealth, unit.health + amount);
  }
  return heroGain;
}

/** 同时为双方英雄增加护甲，供双面效果使用。 */
export function grantArmorToBoth(state, side, amount) {
  state.players[side].armor += Math.max(0, amount);
  state.players[1 - side].armor += Math.max(0, amount);
}

/** 授予单位关键词并同步其专属状态字段。 */
export function grantKeyword(unit, keyword) {
  if (!unit || !keyword || unit.keywords.includes(keyword)) return false;
  unit.keywords.push(keyword);
  if (keyword === 'Ward') unit.shield = true;
  if (keyword === 'Swift') unit.attackReady = true;
  return true;
}

/** 为一组随从增加攻击力并返回影响数量。 */
export function grantAttackBuff(units, amount) {
  for (const unit of units) unit.attack += amount;
  return units.length;
}

/** 为一组随从增加生命上限与当前生命。 */
export function grantHealthBuff(units, amount) {
  for (const unit of units) {
    unit.maxHealth += amount;
    unit.health += amount;
  }
  return units.length;
}

/** 对敌方英雄与所有敌方随从造成范围伤害。 */
export function damageAllEnemies(state, side, amount) {
  const enemy = state.players[1 - side];
  recordDamage(state, damageHero(enemy, amount));
  for (const unit of [...enemy.board]) damageUnit(state, 1 - side, unit, amount);
  return amount;
}

/** 每次伤害一个当前随机存活的敌人。 */
export function damageRandomEnemies(state, side, amount, count) {
  const enemy = state.players[1 - side];
  for (let hit = 0; hit < count; hit += 1) {
    const target = enemy.board[hit % Math.max(enemy.board.length, 1)];
    if (target) damageUnit(state, 1 - side, target, amount);
    else recordDamage(state, damageHero(enemy, amount));
  }
}

/** 消灭敌方场上全部单位并按死亡链顺序处理遗言。 */
export function destroyAllEnemies(state, side) {
  for (const unit of state.players[1 - side].board) unit.health = 0;
  resolveDeaths(state, side);
}

/** 将所有敌方单位逐个弹回其拥有者手牌。 */
export function returnAllEnemies(state, side) {
  const enemy = state.players[1 - side];
  for (const unit of [...enemy.board]) bounceUnit(state, 1 - side, unit);
}

/** 抽牌后按同样数量弃掉手牌最右侧卡牌。 */
export function drawAndDiscard(state, side, count) {
  const drawn = drawFromDeck(state, side, count);
  const hand = state.players[side].hand;
  const discarded = [];
  for (let index = 0; index < drawn.length && hand.length; index += 1) discarded.push(hand.pop());
  return { drawn, discarded };
}

/** 解除友军冻结并允许其在本回合攻击。 */
export function refreshFriendlyUnits(units) {
  units.forEach((unit) => {
    unit.frozen = false;
    unit.attackReady = true;
  });
}

/** 降低指定单位攻防，生命归零时由死亡结算回收。 */
export function debuffUnit(unit, attackLoss, healthLoss) {
  if (!unit) return false;
  unit.attack = Math.max(0, unit.attack - Math.max(0, attackLoss));
  unit.health -= Math.max(0, healthLoss);
  return true;
}

/** 克隆目标单位并放入友方场面，受场面容量限制。 */
export function copyUnit(state, side, target) {
  if (!target || state.players[side].board.length >= MAX_BOARD) return null;
  const copy = JSON.parse(JSON.stringify(target));
  copy.id = `${target.id}-copy-${state.turn}`;
  copy.owner = side;
  copy.attackReady = false;
  state.players[side].board.push(copy);
  return copy;
}

/** 将目标单位移动到另一方场面并更新拥有者。 */
export function stealUnit(state, side, target) {
  if (!target || state.players[side].board.length >= MAX_BOARD) return false;
  const enemy = state.players[1 - side];
  enemy.board = enemy.board.filter((unit) => unit !== target);
  target.owner = side;
  target.attackReady = false;
  state.players[side].board.push(target);
  return true;
}

/** 用指定衍生物替换目标单位并保持场面位置。 */
export function transformUnit(state, target, tokenId) {
  if (!target) return false;
  const owner = target.owner ?? 1 - state.active;
  const board = state.players[owner].board;
  const index = board.indexOf(target);
  const token = cardById(tokenId);
  if (index < 0 || !token) return false;
  board[index] = createUnit(token, owner, state);
  return true;
}

/** 将单位移动到场面中指定位置，保持其他单位顺序。 */
export function repositionUnit(board, unit, position) {
  const current = board.indexOf(unit);
  if (current < 0) return false;
  const [moved] = board.splice(current, 1);
  const destination = Math.max(0, Math.min(board.length, position));
  board.splice(destination, 0, moved);
  return true;
}

/** 设置单位当前生命并同步其最大生命下限。 */
export function setUnitHealth(unit, health) {
  if (!unit) return false;
  unit.maxHealth = Math.max(1, health);
  unit.health = unit.maxHealth;
  return true;
}

/** 获取面向英雄或随从目标的合法效果验证结果。 */
export function validateEffectTarget(state, side, target, kind = 'any') {
  if (!target) return kind === 'none';
  if (target.hero) {
    if (kind === 'enemyUnit' || kind === 'allyUnit') return false;
    return target.side === side ? kind !== 'enemy' && kind !== 'enemyHero' : kind !== 'ally' && kind !== 'allyHero';
  }
  const isFriendly = state.players[side].board.includes(target);
  if (!isFriendly && !state.players[1 - side].board.includes(target)) return false;
  if (kind === 'enemy' || kind === 'enemyUnit' || kind === 'enemyHero') return !isFriendly;
  if (kind === 'ally' || kind === 'allyUnit' || kind === 'allyHero') return isFriendly;
  return true;
}

/** 返回相邻友军的实时攻防光环加成。 */
export function adjacentAura(board, index) {
  const left = board[index - 1];
  const right = board[index + 1];
  return {
    attack: Number(Boolean(left?.keywords.includes('Rally'))) + Number(Boolean(right?.keywords.includes('Rally'))),
    health: Number(Boolean(left?.keywords.includes('Guard'))) + Number(Boolean(right?.keywords.includes('Guard'))),
  };
}

/** 检查单位是否因召唤失调、冻结或死亡而不能攻击。 */
export function canUnitAttack(unit) {
  return Boolean(unit && unit.health > 0 && unit.attackReady && !unit.frozen);
}

/** 为对局生成可供回放记录的规则操作快照。 */
export function describeRuleAction(action) {
  return {
    type: action.type,
    cardId: action.cardId ?? null,
    attackerId: action.attacker?.id ?? null,
    targetId: action.target?.id ?? (action.target?.hero ? `hero-${action.target.side}` : null),
  };
}

/** 返回英雄技能是否具备足够资源与合法状态。 */
export function canUseHeroSkill(state, side = state.active) {
  const player = state.players[side];
  return player.mana >= HERO_SKILL_COST && !player.skillUsed && state.winner === null;
}

/** 获取当前可以尝试的每张手牌索引。 */
export function playableHandIndices(state, side = state.active) {
  const player = state.players[side];
  return player.hand.flatMap((id, index) => {
    const card = cardById(id);
    const affordable = card && card.cost <= player.mana;
    const hasRoom = card?.type !== 'unit' || player.board.length < MAX_BOARD;
    return affordable && hasRoom ? [index] : [];
  });
}

/** 获取指定随从可攻击的所有合法目标。 */
export function attackOptions(state, side, unit) {
  if (!canUnitAttack(unit)) return [];
  return legalAttackTargets(state, side, unit);
}

/** 返回未被沉默单位的遗言效果。 */
export function deathrattleFor(unit) {
  return unit.silenced ? null : unit.deathrattle ?? null;
}

/** 检查场面上的守护是否完全限制英雄攻击。 */
export function hasGuardBlocker(state, side) {
  return state.players[1 - side].board.some((unit) => unit.keywords.includes('Guard') && unit.health > 0);
}

/** 返回单位当前的防御属性快照。 */
export function unitDefense(unit) {
  return {
    health: unit.health,
    armor: unit.armor ?? 0,
    shielded: Boolean(unit.shield || unit.keywords.includes('Ward')),
    guarded: unit.keywords.includes('Guard'),
    frozen: Boolean(unit.frozen),
  };
}

/** 估算未被守护阻挡时本回合的英雄攻击伤害。 */
export function potentialFaceDamage(state, side) {
  if (hasGuardBlocker(state, side)) return 0;
  return state.players[side].board
    .filter((unit) => canUnitAttack(unit))
    .reduce((total, unit) => total + unit.attack, 0);
}

/** 按目标需求枚举对局内所有可选随从。 */
export function unitsForTarget(state, side, kind = 'any') {
  const friendly = state.players[side].board;
  const enemy = state.players[1 - side].board;
  if (kind === 'enemy' || kind === 'enemyUnit') return [...enemy];
  if (kind === 'ally' || kind === 'allyUnit') return [...friendly];
  return [...friendly, ...enemy];
}

/** 根据花色给英雄技能返回其执行原语。 */
export function heroSkillPrimitive(championIndex) {
  return ['damage', 'draw', 'armor', 'ward', 'summon', 'heal'][championIndex % 6];
}

/** 返回单位从当前站位能影响到的邻接单位。 */
export function neighboringUnits(board, unit) {
  const index = board.indexOf(unit);
  if (index < 0) return [];
  return [board[index - 1], board[index + 1]].filter(Boolean);
}

/** 计算单个单位攻击时受到的荆棘反伤。 */
export function thornsDamage(unit) {
  return unit.keywords.includes('Thorns') ? THORNS_DAMAGE : 0;
}

/** 检查场面单位是否达到上限并返回剩余召唤空间。 */
export function openBoardSlots(player) {
  return Math.max(0, MAX_BOARD - player.board.length);
}

/** 安全消耗当前玩家折扣，支付费用后不影响后续回合。 */
export function consumeDiscount(player) {
  const discount = player.discount ?? 0;
  player.discount = 0;
  return discount;
}

/** 创建单位攻击前的稳定数据快照用于日志和回放。 */
export function attackSnapshot(attacker, target) {
  return {
    attacker: attacker.id,
    target: target.hero ? `hero-${target.side}` : target.id,
    attack: attacker.attack,
    targetHealth: target.hero ? null : target.health,
  };
}

/** 返回指定关键词在当前场面中的单位列表。 */
export function unitsWithKeyword(player, keyword) {
  return player.board.filter((unit) => unit.keywords.includes(keyword));
}

/** 清除双方已阵亡单位但保留遗言效果不再触发。 */
export function purgeDeadUnits(state) {
  for (const player of state.players) player.board = player.board.filter((unit) => unit.health > 0);
}

/** 验证目标属于对局场面或一方英雄。 */
export function targetExists(state, target) {
  if (target?.hero) return state.players[target.side] !== undefined;
  return state.players.some((player) => player.board.includes(target));
}

/** 给存活单位增加攻击与生命上限。 */
export function applyBuff(unit, attack, health) {
  if (!unit) return false;
  unit.attack += attack;
  unit.health += health;
  unit.maxHealth += health;
  return true;
}

/** 按 ID 召唤衍生物，并遵守场面上限。 */
export function summonToken(state, side, tokenId, count = 1) {
  const player = state.players[side];
  const token = cardById(tokenId);
  if (!token) return 0;
  let summoned = 0;
  while (summoned < count && player.board.length < MAX_BOARD) {
    player.board.push(createUnit(token, side, state));
    summoned += 1;
  }
  return summoned;
}

/** 触发指定关键词的即时效果。 */
export function triggerKeyword(state, side, unit, keyword) {
  if (!unit?.keywords.includes(keyword)) return false;
  state.keywordsTriggered = (state.keywordsTriggered ?? 0) + 1;
  if (keyword === 'Rally') {
    const board = state.players[side].board;
    const index = board.indexOf(unit);
    [board[index - 1], board[index + 1]].filter(Boolean).forEach((ally) => { ally.attack += 1; });
  }
  if (keyword === 'Battlecry') {
    const card = cardById(unit.cardId);
    if (card?.effect) resolveEffect(state, side, card.effect, null, card, unit);
  }
  return true;
}

/** 使单位失去关键词、护盾与可触发遗言能力。 */
export function silenceUnit(unit) {
  unit.keywords = [];
  unit.shield = false;
  unit.silenced = true;
  return unit;
}

/** 将单位弹回其拥有者手中；手牌已满则直接离场。 */
export function bounceUnit(state, side, unit) {
  const player = state.players[side];
  player.board = player.board.filter((entry) => entry !== unit);
  if (player.hand.length < MAX_HAND && unit.cardId) player.hand.push(unit.cardId);
}

/** 对单位造成伤害，处理 Ward 与死亡回收。 */
export function damageUnit(state, side, target, amount) {
  if (!target || target.health <= 0 || amount <= 0) return false;
  if (target.shield || target.keywords.includes('Ward')) {
    target.shield = false;
    target.keywords = target.keywords.filter((keyword) => keyword !== 'Ward');
    return true;
  }
  const before = target.health;
  const dealt = Math.min(before, Math.max(0, Math.floor(amount)));
  target.health -= dealt;
  recordDamage(state, dealt);
  resolveDeaths(state, side);
  return true;
}

/** 结算死亡与有界遗言链，清除阵亡单位并触发其数据遗言。 */
export function resolveDeaths(state, side) {
  let chain = 0;
  let changed = true;
  while (changed && chain < MAX_BOARD * 2) {
    changed = false;
    for (const owner of [side, 1 - side]) {
      const player = state.players[owner];
      const dead = player.board.filter((unit) => unit.health <= 0);
      if (!dead.length) continue;
      changed = true;
      player.board = player.board.filter((unit) => unit.health > 0);
      for (const unit of dead) {
        if (!unit.silenced && unit.deathrattle) resolveEffect(state, owner, unit.deathrattle, null, unit);
        chain += 1;
        if (chain >= MAX_BOARD * 2) break;
      }
    }
  }
  return chain;
}

/** 计算随从攻击的守护限制与可攻击英雄。 */
export function legalAttackTargets(state, side, attacker) {
  const enemy = state.players[1 - side];
  const guards = enemy.board.filter((unit) => unit.keywords.includes('Guard'));
  if (guards.length) return guards;
  return [...enemy.board, { hero: true, side: 1 - side, life: enemy.life }];
}

/** 检查当前攻击目标是否满足守护与攻击状态。 */
export function canAttack(state, side, attacker, target) {
  if (!attacker || !attacker.attackReady || attacker.frozen) return false;
  return legalAttackTargets(state, side, attacker).some((legal) =>
    legal === target || (legal.hero && target?.hero && legal.side === target.side),
  );
}

/** 执行双向战斗、顺劈、荆棘、吸血、剧毒及死亡结算。 */
export function resolveAttack(state, side, attacker, target) {
  if (!canAttack(state, side, attacker, target)) return false;
  attacker.attackReady = false;
  if (target.hero) {
    const dealt = recordDamage(state, damageHero(state.players[target.side], attacker.attack));
    if (attacker.keywords.includes('Lifesteal')) state.players[side].life += dealt;
  } else {
    const enemyBoard = state.players[1 - side].board;
    const targetIndex = enemyBoard.indexOf(target);
    const cleaveTargets = [enemyBoard[targetIndex - 1], enemyBoard[targetIndex + 1]].filter(Boolean);
    const warded = Boolean(target.shield || target.keywords.includes('Ward'));
    const startingHealth = target.health;
    damageUnit(state, 1 - side, target, attacker.attack);
    if (!warded && attacker.keywords.includes('Venom') && attacker.attack > 0) target.health = 0;
    const damageDealt = warded ? 0 : Math.min(attacker.attack, startingHealth);
    if (target.health > 0 && target.attack > 0) {
      const attackerWarded = Boolean(attacker.shield || attacker.keywords.includes('Ward'));
      damageUnit(state, side, attacker, target.attack);
      if (!attackerWarded && target.keywords.includes('Venom')) attacker.health = 0;
    }
    if (attacker.keywords.includes('Cleave')) {
      for (const adjacent of cleaveTargets) {
        damageUnit(state, 1 - side, adjacent, attacker.attack);
      }
    }
    if (target.keywords.includes('Thorns')) damageUnit(state, side, attacker, THORNS_DAMAGE);
    if (attacker.keywords.includes('Lifesteal')) {
      state.players[side].life += Math.min(damageDealt, target.maxHealth ?? startingHealth);
    }
  }
  resolveDeaths(state, side);
  checkWinner(state);
  return true;
}

/** 回合开始时补充水晶、解冻并抽牌。 */
export function startTurn(state, side = state.active) {
  state.active = side;
  const player = state.players[side];
  player.maxMana = Math.min(MAX_MANA, player.maxMana + 1);
  player.mana = player.maxMana;
  player.skillUsed = false;
  player.board.forEach((unit) => {
    unit.attackReady = !unit.frozen;
    unit.summoned = false;
    unit.frozen = false;
  });
  state.cardsPlayedThisTurn = 0;
  drawFromDeck(state, side);
  return state;
}

/** 结束当前回合并启动另一方回合。 */
export function endTurn(state) {
  if (state.winner !== null) return state;
  state.turn += 1;
  if (state.active === 1) state.rounds += 1;
  startTurn(state, 1 - state.active);
  return state;
}

/** 执行英雄技能原语并遵守能量和每回合一次限制。 */
export function useHeroSkill(state, side = state.active, target = null) {
  const player = state.players[side];
  if (player.mana < HERO_SKILL_COST || player.skillUsed) return false;
  player.mana -= HERO_SKILL_COST;
  player.skillUsed = true;
  const championIndex = Number(player.champion) || 0;
  const champion = CHAMPIONS[championIndex % CHAMPIONS.length];
  const skill = champion.skillEffect;
  const skillTarget = target ?? (skill.primitive === 'ward' || skill.primitive === 'heal' ? player.board[0] ?? { hero: true, side } : null);
  resolveEffect(state, side, skill.primitive, skillTarget, skill);
  checkWinner(state);
  return true;
}

/** 获取当前英雄技能的合法目标列表。 */
export function legalSkillTargets(state, side) {
  return [...state.players[side].board, ...state.players[1 - side].board, { hero: true, side }, { hero: true, side: 1 - side }];
}
