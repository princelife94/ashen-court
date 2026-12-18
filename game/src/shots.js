/** 可复现摆台工厂：所有战斗单位均由真实规则引擎构建。 */

import { createGame, checkWinner } from './state.js';
import { createUnit, damageHero, legalAttackTargets } from './rules.js';
import { cardById } from './cards.js';

const TABLE_PLAYER_HAND = Object.freeze(['c2', 'c7', 'c12', 'c21', 'c33', 'c44']);
const TABLE_ENEMY_HAND = Object.freeze(['c1', 'c2', 'c3', 'c4', 'c5']);
const TABLE_PLAYER_UNITS = Object.freeze(['c10', 'c4', 'c14', 'c8']);
const TABLE_ENEMY_UNITS = Object.freeze(['c8', 'c6', 'c12', 'c10']);
const TABLE_LIFE = Object.freeze({ player: 24, enemy: 17 });

function cardUnit(state, side, cardId, extra = {}) {
  const card = cardById(cardId);
  if (!card) throw new Error(`Unknown screenshot card: ${cardId}`);
  return createUnit(card, side, state, {
    summoned: false,
    attackReady: true,
    ...extra,
  });
}

function setUnitKeywords(unit, keywords) {
  unit.keywords = [...new Set(keywords)];
  unit.shield = unit.keywords.includes('Ward');
  return unit;
}

function buildPlayerLine(state) {
  const units = TABLE_PLAYER_UNITS.map((cardId, index) => cardUnit(state, 0, cardId));
  setUnitKeywords(units[0], ['Guard']);
  setUnitKeywords(units[1], ['Ward']);
  units[1].shield = true;
  setUnitKeywords(units[2], ['Thorns']);
  setUnitKeywords(units[3], ['Cleave']);
  return units;
}

function buildEnemyLine(state) {
  const units = TABLE_ENEMY_UNITS.map((cardId, index) => cardUnit(state, 1, cardId));
  setUnitKeywords(units[0], ['Guard']);
  setUnitKeywords(units[1], ['Ward']);
  units[1].shield = true;
  setUnitKeywords(units[2], ['Thorns']);
  setUnitKeywords(units[3], ['Venom']);
  return units;
}

function applyMidgameFacts(state) {
  const player = state.players[0];
  const enemy = state.players[1];
  player.life = TABLE_LIFE.player;
  enemy.life = TABLE_LIFE.enemy;
  player.mana = 7;
  player.maxMana = 10;
  enemy.mana = 4;
  enemy.maxMana = 7;
  player.hand = [...TABLE_PLAYER_HAND];
  enemy.hand = [...TABLE_ENEMY_HAND];
  player.board = buildPlayerLine(state);
  enemy.board = buildEnemyLine(state);
  state.rounds = 6;
  state.turn = 7;
  state.active = 0;
  state.maximumDamage = 6;
  state.totalDamage = 31;
  state.damage = 17;
  return state;
}

function selectDemonstrationAttacker(state) {
  const player = state.players[0];
  const attackerIndex = player.board.findIndex((unit) => unit.attackReady && unit.attack > 0);
  if (attackerIndex < 0) return null;
  const attacker = player.board[attackerIndex];
  const legalTargets = legalAttackTargets(state, 0, attacker);
  const guardTarget = legalTargets.find((target) => !target.hero && target.keywords.includes('Guard'));
  return guardTarget ? { attackerIndex, target: guardTarget } : { attackerIndex, target: legalTargets[0] };
}

function prepareTableShot() {
  const state = createGame(0, 'Screenshot Table', 'shot-table');
  applyMidgameFacts(state);
  const selection = selectDemonstrationAttacker(state);
  if (selection) {
    state.selected = null;
    state.shotAttackerIndex = selection.attackerIndex;
    state.shotTarget = selection.target.id;
  }
  state.shot = 'table';
  return state;
}

function prepareResultShot(victory) {
  const state = buildSettledState(victory, 'shot-result');
  state.mode = 'Screenshot Result';
  state.rounds = 9;
  state.turn = 18;
  state.totalDamage = 47;
  state.maximumDamage = 8;
  state.damage = 47;
  if (victory) state.players[0].life = 14;
  state.shot = victory ? 'victory' : 'defeat';
  return state;
}

function prepareTitleShot() {
  const state = createGame(0, 'Screenshot Title', 'shot-title');
  state.shot = 'title';
  return state;
}

const SHOT_BUILDERS = Object.freeze({
  table: () => ({ screen: 'battle', state: prepareTableShot() }),
  title: () => ({ screen: 'title', state: prepareTitleShot() }),
  victory: () => ({ screen: 'result', state: prepareResultShot(true) }),
  defeat: () => ({ screen: 'result', state: prepareResultShot(false) }),
});

/** 根据标准摆台名返回可直接交给真实绘制器的屏幕与状态。 */
export function buildShot(name) {
  const builder = SHOT_BUILDERS[name];
  return builder ? builder() : null;
}

/** 读取 location 查询参数；未知名字返回 null 且不污染全局状态。 */
export function loadShot(search = null) {
  const query = search ?? (typeof location === 'undefined' ? '' : location.search);
  const name = new URLSearchParams(query).get('shot');
  if (!name) return null;
  const shot = buildShot(name);
  if (!shot && typeof console !== 'undefined') {
    console.warn(`Unknown screenshot setup: ${name}`);
  }
  return shot;
}

/** 验证桌面摆台所需的关键数据与单位关键词确实存在。 */
export function auditTableShot(state = prepareTableShot()) {
  const player = state.players[0];
  const enemy = state.players[1];
  const allUnits = [...player.board, ...enemy.board];
  const keywords = new Set(allUnits.flatMap((unit) => unit.keywords));
  const selection = selectDemonstrationAttacker(state);
  return {
    playerUnits: player.board.length,
    enemyUnits: enemy.board.length,
    playerHand: player.hand.length,
    enemyHand: enemy.hand.length,
    playerLife: player.life,
    enemyLife: enemy.life,
    mana: player.mana,
    maxMana: player.maxMana,
    hasGuard: keywords.has('Guard'),
    hasWard: keywords.has('Ward'),
    hasThorns: keywords.has('Thorns'),
    selectedAttacker: selection?.attackerIndex ?? null,
    selectedTarget: selection?.target?.id ?? null,
  };
}

/** 使用引擎伤害原语构造可验证的真实胜负状态。 */
export function buildSettledState(victory, seed = 'shot-settled') {
  const state = createGame(0, 'Screenshot Result', `${seed}-${victory}`);
  const loser = victory ? 1 : 0;
  const dealt = damageHero(state.players[loser], state.players[loser].life);
  state.active = 1 - loser;
  checkWinner(state);
  state.rounds = 7;
  state.totalDamage = dealt;
  state.maximumDamage = dealt;
  state.damage = dealt;
  return state;
}

/** 返回支持的截图摆台名称。 */
export function shotNames() {
  return Object.keys(SHOT_BUILDERS);
}

/** 确认截图状态胜负标识与生命状态保持一致。 */
export function validateShotState(state) {
  if (!state || !Array.isArray(state.players) || state.players.length !== 2) return false;
  if (state.shot === 'table') {
    const facts = auditTableShot(state);
    return facts.playerUnits >= 3
      && facts.enemyUnits >= 3
      && facts.playerHand >= 5
      && facts.enemyHand >= 5
      && facts.hasGuard
      && facts.hasWard
      && facts.hasThorns;
  }
  if (state.shot === 'victory') return state.winner === 0 && state.players[1].life <= 0;
  if (state.shot === 'defeat') return state.winner === 1 && state.players[0].life <= 0;
  return state.shot === 'title';
}
