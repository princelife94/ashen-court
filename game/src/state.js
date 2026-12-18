import { Random } from './random.js';
import {
  GAME_LIMITS, MAX_BOARD, MAX_HAND, MAX_MANA, SECOND_PLAYER_BONUS,
  STARTING_HAND, STARTING_LIFE, STARTING_MANA,
} from './config.js';
import { makeDeck } from './decks.js';
import { cardById } from './cards.js';

/** 创建没有函数或循环引用、可安全 JSON 克隆的玩家数据。 */
export function createPlayer(champion, deck, side = 0) {
  return {
    champion,
    life: STARTING_LIFE,
    armor: 0,
    mana: side === 0 ? STARTING_MANA : 0,
    maxMana: side === 0 ? STARTING_MANA : 0,
    deck: [...deck],
    hand: [],
    board: [],
    fatigue: 0,
    skillUsed: false,
    discount: 0,
  };
}

/** 创建确定种子的对局，并执行起手与后手补偿抽牌。 */
export function createGame(champion = 0, mode = 'Quick Duel', seed = 11) {
  const random = new Random(seed);
  const firstDeck = random.shuffle(makeDeck(champion));
  const secondDeck = random.shuffle(makeDeck((champion + 1) % 6));
  const state = {
    phase: 'battle',
    mode,
    turn: 1,
    active: 0,
    players: [createPlayer(champion, firstDeck), createPlayer((champion + 1) % 6, secondDeck, 1)],
    selected: null,
    log: ['The Ashen Court opens its gates.'],
    winner: null,
    damage: 0,
    totalDamage: 0,
    maximumDamage: 0,
    cardsPlayed: 0,
    minionsSummoned: 0,
    spellsCast: 0,
    keywordsTriggered: 0,
    rounds: 0,
    cardsPlayedThisTurn: 0,
    turnLimit: GAME_LIMITS.maximumTurns,
    seed: String(seed),
    rulesVersion: 1,
  };
  for (let draw = 0; draw < STARTING_HAND; draw += 1) drawFromDeck(state, 0);
  for (let draw = 0; draw < STARTING_HAND + SECOND_PLAYER_BONUS; draw += 1) drawFromDeck(state, 1);
  return state;
}

/** 深克隆游戏纯数据，不共享玩家、场面或日志引用。 */
export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/** 将消息追加到有界日志，避免模拟造成无限增长。 */
export function logEvent(state, message) {
  state.log.push(String(message));
  if (state.log.length > GAME_LIMITS.maximumLogEntries) {
    state.log.splice(0, state.log.length - GAME_LIMITS.maximumLogEntries);
  }
}

/** 从牌库抽牌；空牌库触发递增疲劳，满手牌则烧掉抽到的牌。 */
export function drawFromDeck(state, side, count = 1) {
  const player = state.players[side];
  const drawn = [];
  for (let index = 0; index < count; index += 1) {
    if (player.deck.length === 0) {
      player.fatigue += 1;
      const actualDamage = damageHero(player, player.fatigue);
      state.totalDamage = (state.totalDamage ?? state.damage ?? 0) + actualDamage;
      state.maximumDamage = Math.max(state.maximumDamage ?? 0, actualDamage);
      state.damage = state.totalDamage;
      logEvent(state, `${side === 0 ? 'You' : 'Enemy'} take ${player.fatigue} fatigue damage.`);
      checkWinner(state);
      continue;
    }
    const cardId = player.deck.shift();
    if (player.hand.length >= MAX_HAND) {
      logEvent(state, `${side === 0 ? 'Your' : 'Enemy'} card burns at the hand limit.`);
      continue;
    }
    player.hand.push(cardId);
    drawn.push(cardId);
  }
  return drawn;
}

/** 对英雄造成伤害，先消耗护甲并返回实际生命损失。 */
export function damageHero(player, amount) {
  const damage = Math.max(0, Math.floor(amount));
  const absorbed = Math.min(player.armor, damage);
  player.armor -= absorbed;
  const lifeDamage = damage - absorbed;
  player.life -= lifeDamage;
  return lifeDamage;
}

/** 治疗英雄且不超过生命上限，返回实际治疗量。 */
export function healHero(player, amount, maximum = STARTING_LIFE) {
  const before = player.life;
  player.life = Math.min(maximum, player.life + Math.max(0, Math.floor(amount)));
  return player.life - before;
}

/** 根据双方生命状态设置胜者，平局以当前行动方失败处理。 */
export function checkWinner(state) {
  const [first, second] = state.players;
  if (first.life > 0 && second.life > 0) return null;
  state.winner = first.life <= 0 && second.life <= 0 ? 1 - state.active : first.life <= 0 ? 1 : 0;
  state.phase = 'result';
  return state.winner;
}

/** 返回当前回合可支付费用，支持折扣并保证不会出现负值。 */
export function cardCost(card, player) {
  return Math.max(0, card.cost - (player.discount ?? 0));
}

/** 将指定英雄的状态按有限、可序列化数据重置为新局。 */
export function resetPlayer(player, champion, deck, side) {
  const fresh = createPlayer(champion, deck, side);
  Object.keys(player).forEach((key) => delete player[key]);
  Object.assign(player, fresh);
  return player;
}

/** 创建纯数据的谜题局面，引用谜题记录中的手牌与场面 ID。 */
export function createPuzzleState(puzzle, champion = 0) {
  const state = createGame(champion, 'Puzzles', `puzzle-${puzzle.id}`);
  state.players[0].hand = [...puzzle.hand];
  state.players[0].mana = puzzle.mana;
  state.players[0].maxMana = puzzle.mana;
  state.players[1].life = puzzle.enemyLife;
  state.players[0].board = puzzle.ownBoard.map((id, index) => createPuzzleUnit(id, index));
  state.players[1].board = puzzle.enemyBoard.map((id, index) => createPuzzleUnit(id, index));
  state.players[1].deck = [];
  state.players[1].hand = [];
  state.puzzleId = puzzle.id;
  state.puzzleHint = puzzle.hint;
  return state;
}

/** 建立谜题初始单位的最小可克隆状态。 */
export function createPuzzleUnit(id, index = 0) {
  const card = cardById(id);
  return {
    id: `puzzle-${id}-${index}`,
    cardId: id,
    attack: card?.attack ?? 0,
    health: card?.health ?? 1,
    maxHealth: card?.health ?? 1,
    keywords: [...(card?.keywords ?? [])],
    attackReady: true,
    summoned: false,
    frozen: false,
    shield: false,
    silenced: false,
  };
}

/** 以可选上限安全设置英雄生命并返回生命变化。 */
export function setHeroLife(player, life, maximum = STARTING_LIFE) {
  const previousLife = player.life;
  player.life = Math.max(0, Math.min(maximum, Math.floor(life)));
  return player.life - previousLife;
}

/** 增加英雄护甲，忽略负值并返回实际增加量。 */
export function gainArmor(player, amount) {
  const gained = Math.max(0, Math.floor(amount));
  player.armor += gained;
  return gained;
}

/** 直接抽取已知牌库顶牌，不触发疲劳，用于测试与谜题构造。 */
export function drawKnownCard(player) {
  if (!player.deck.length || player.hand.length >= MAX_HAND) return null;
  return player.hand.push(player.deck.shift()) && player.hand[player.hand.length - 1];
}

/** 检查对局数据结构的必要字段与数组容量。 */
export function validateState(state) {
  const errors = [];
  if (!Array.isArray(state.players) || state.players.length !== 2) errors.push('A game requires two players.');
  if (!Number.isInteger(state.active) || state.active < 0 || state.active > 1) errors.push('The active side is invalid.');
  for (const [side, player] of (state.players ?? []).entries()) {
    if (player.hand.length > MAX_HAND) errors.push(`Player ${side} exceeds the hand limit.`);
    if (player.board.length > MAX_BOARD) errors.push(`Player ${side} exceeds the board limit.`);
    if (!Number.isFinite(player.life) || !Number.isFinite(player.mana)) errors.push(`Player ${side} has invalid resources.`);
  }
  return errors;
}

/** 获取双方都可安全读取的简化分数与资源概况。 */
export function summarizeState(state) {
  return state.players.map((player, side) => ({
    side,
    life: player.life,
    armor: player.armor,
    mana: player.mana,
    maxMana: player.maxMana,
    handSize: player.hand.length,
    deckSize: player.deck.length,
    boardSize: player.board.length,
    fatigue: player.fatigue,
  }));
}

/** 生成适用于重放与调试的稳定 JSON 快照。 */
export function serializeState(state) {
  return JSON.stringify(state);
}

/** 从序列化快照恢复独立的对局数据。 */
export function deserializeState(snapshot) {
  const restored = JSON.parse(snapshot);
  if (validateState(restored).length) throw new TypeError('Invalid game snapshot.');
  return restored;
}

/** 统一将操作结果写入事件日志并返回结果。 */
export function recordAction(state, action, result) {
  logEvent(state, `${action}: ${result ? 'success' : 'rejected'}.`);
  return result;
}

/** 计算双方生命差，正数代表指定一方占优。 */
export function lifeAdvantage(state, side) {
  return state.players[side].life - state.players[1 - side].life;
}

/** 统计双方场面单位攻防总值，用于 AI 与挑战目标判断。 */
export function boardStrength(player) {
  return player.board.reduce((total, unit) => total + unit.attack + unit.health, 0);
}

/** 返回当前对局是否已进入结束阶段。 */
export function isGameOver(state) {
  return state.phase === 'result' || state.winner !== null;
}

/** 清除选择状态，避免重新开始或结束对局后保留索引。 */
export function clearSelection(state) {
  state.selected = null;
  state.selectedTarget = null;
  return state;
}
