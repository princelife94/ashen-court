/** 全局数值、花色、关键词、难度、性格、模式与主题配置。 */
export const CANVAS = Object.freeze({ width: 1280, height: 800 });
export const WIDTH = CANVAS.width;
export const HEIGHT = CANVAS.height;
export const MAX_HAND = 8;
export const MAX_BOARD = 5;
export const DECK_SIZE = 24;
export const STARTING_LIFE = 30;
export const STARTING_HAND = 3;
export const SECOND_PLAYER_BONUS = 1;
export const STARTING_MANA = 1;
export const FIRST_SIDE = 0;
export const SECOND_SIDE = 1;
export const MAX_MANA = 10;
export const MAX_CARD_COST = MAX_MANA;
export const MIN_CARD_COST = 1;
export const HERO_SKILL_COST = 2;
export const FATIGUE_START = 1;
export const COMBO_ATTACK_BONUS = 1;
export const FRENZY_ATTACK_BONUS = 2;
export const THORNS_DAMAGE = 1;
export const STARTING_ARMOR = 0;
export const TOKEN_PREFIX = 'token';

/** 花色用颜色与形状共同表达，包含 Neutral 中立牌。 */
export const SUITS = Object.freeze({
  Ember: { color: '#ff7048', shape: 'flame', label: 'Ember' },
  Tide: { color: '#59c9ed', shape: 'wave', label: 'Tide' },
  Thorn: { color: '#83d883', shape: 'leaf', label: 'Thorn' },
  Star: { color: '#c69aff', shape: 'star', label: 'Star' },
  Neutral: { color: '#e9d7b0', shape: 'circle', label: 'Neutral' },
});

export const RARITY = Object.freeze({
  Common: '#c8c6cc',
  Rare: '#56a9ff',
  Epic: '#c57aff',
  Legendary: '#ffc84b',
});

/** 关键词说明是规则数据的一部分，可直接用于图鉴。 */
export const KEYWORD_RULES = Object.freeze({
  Guard: 'Enemies must attack a Guard while one is present.',
  Venom: 'Any damage this unit deals to a unit destroys it.',
  Swift: 'May attack on the turn it is summoned.',
  Ward: 'Prevent the next instance of damage to this unit.',
  Cleave: 'Attacks also damage the target’s adjacent units.',
  Freeze: 'A frozen unit skips its next attack.',
  Thorns: 'Deal damage back to units that attack this unit.',
  Lifesteal: 'Damage dealt by this unit restores your hero.',
  Rally: 'When played, grant adjacent allies +1 attack.',
  Silence: 'Remove a unit’s keywords and ongoing abilities.',
  Combo: 'Gain a bonus if another card was played this turn.',
  Battlecry: 'Resolve this effect when the card is played.',
});
export const KEYWORDS = Object.freeze(Object.keys(KEYWORD_RULES));

export const RULES = Object.freeze({
  maxHand: MAX_HAND,
  maxBoard: MAX_BOARD,
  deckSize: DECK_SIZE,
  startingLife: STARTING_LIFE,
  startingHand: STARTING_HAND,
  secondPlayerBonus: SECOND_PLAYER_BONUS,
  maxMana: MAX_MANA,
  heroSkillCost: HERO_SKILL_COST,
  fatigueStart: FATIGUE_START,
  comboAttackBonus: COMBO_ATTACK_BONUS,
  frenzyAttackBonus: FRENZY_ATTACK_BONUS,
  thornsDamage: THORNS_DAMAGE,
});

export const DIFFICULTIES = Object.freeze({
  easy: { mistakeChance: 0.25, lookahead: 1, scoreNoise: 2.5 },
  normal: { mistakeChance: 0.1, lookahead: 2, scoreNoise: 1 },
  hard: { mistakeChance: 0, lookahead: 3, scoreNoise: 0 },
});

export const PERSONALITIES = Object.freeze({
  aggressive: { face: 1.8, trade: 0.6, defense: 0.45, value: 0.8 },
  guardian: { face: 0.7, trade: 1.3, defense: 1.8, value: 1.1 },
  tactician: { face: 1, trade: 1.1, defense: 1.1, value: 1.5 },
});

export const MODES = Object.freeze([
  'Quick Duel',
  'Gauntlet',
  'Draft',
  'Puzzles',
  'Collection',
  'How to Play',
]);

export const THEME = Object.freeze({
  background: '#17151e',
  panel: '#302b37',
  table: '#272431',
  gold: '#f2d492',
  parchment: '#d7cbb7',
  damage: '#ff635d',
  healing: '#83d883',
  frost: '#59c9ed',
});

/** 战斗日志事件名集中管理，避免规则散落文本判别。 */
export const LOG_EVENTS = Object.freeze({
  gameStart: 'game.start',
  cardPlayed: 'card.played',
  unitAttacked: 'unit.attacked',
  unitDied: 'unit.died',
  heroDamaged: 'hero.damaged',
  heroHealed: 'hero.healed',
  turnStarted: 'turn.started',
  turnEnded: 'turn.ended',
  fatigue: 'player.fatigue',
  cardBurned: 'card.burned',
  skillUsed: 'hero.skill',
  gameEnded: 'game.ended',
});

/** 判定斩杀、对局超时与战斗目标的基础规则常数。 */
export const GAME_LIMITS = Object.freeze({
  maximumTurns: 200,
  maximumLogEntries: 80,
  maximumDeathChain: MAX_BOARD * 2,
  minimumCost: 0,
  lethalScore: 10000,
  attackReadyBonus: 0.7,
  baseUnitAttackWeight: 1.1,
  baseUnitHealthWeight: 0.75,
  maximumLife: STARTING_LIFE,
  minimumAttack: 0,
  minimumHealth: 1,
  minimumProbability: 0,
  maximumProbability: 1,
  maximumHeroHealth: STARTING_LIFE,
});

/** 各效果类型允许的目标类别定义。 */
export const TARGET_KINDS = Object.freeze({
  enemy: 'enemy',
  enemyUnit: 'enemyUnit',
  enemyHero: 'enemyHero',
  ally: 'ally',
  allyUnit: 'allyUnit',
  allyHero: 'allyHero',
  any: 'any',
  none: 'none',
});

/** 轮抽稀有度权重和默认候选数量。 */
export const DRAFT_RULES = Object.freeze({
  choices: 3,
  picks: 20,
  commonWeight: 60,
  rareWeight: 27,
  epicWeight: 10,
  legendaryWeight: 3,
});

/** 关键模式的明确牌局容量及胜利条件。 */
export const MODE_RULES = Object.freeze({
  quickDuel: { rounds: null, winCondition: 'defeat the enemy hero' },
  gauntlet: { stages: 8, lossesAllowed: 0 },
  draft: { choices: 20, cardsPerChoice: 3, deckSize: DECK_SIZE },
  puzzles: { count: 12, objective: 'lethal this turn' },
  collection: { cards: 60 },
  tutorial: { lessons: 6 },
});
