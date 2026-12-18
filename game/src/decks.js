import { CARDS, cardById } from './cards.js';
import { Random } from './random.js';
/** 六套逐条配置的 24 张牌组，保留每张真实卡牌引用。 */
export const PREBUILT_DECKS = [
  {
    id: "ember-march",
    name: "Red Furnace March",
    champion: 0,
    cards: [
      "c1",
      "c3",
      "c6",
      "c8",
      "c11",
      "c14",
      "c16",
      "c21",
      "c26",
      "c31",
      "c36",
      "c41",
      "c46",
      "c51",
      "c56",
      "c2",
      "c7",
      "c12",
      "c17",
      "c22",
      "c27",
      "c32",
      "c37",
      "c42",
    ],
  },
  {
    id: "tide-echoes",
    name: "Echoes Below",
    champion: 1,
    cards: [
      "c2",
      "c7",
      "c12",
      "c17",
      "c22",
      "c27",
      "c32",
      "c37",
      "c42",
      "c47",
      "c52",
      "c57",
      "c1",
      "c6",
      "c11",
      "c16",
      "c21",
      "c26",
      "c31",
      "c36",
      "c41",
      "c46",
      "c51",
      "c56",
    ],
  },
  {
    id: "green-court",
    name: "The Green Court",
    champion: 2,
    cards: [
      "c3",
      "c8",
      "c13",
      "c18",
      "c23",
      "c28",
      "c33",
      "c38",
      "c43",
      "c48",
      "c53",
      "c58",
      "c4",
      "c9",
      "c14",
      "c19",
      "c24",
      "c29",
      "c34",
      "c39",
      "c44",
      "c49",
      "c54",
      "c59",
    ],
  },
  {
    id: "dusk-prism",
    name: "Dusk Prism",
    champion: 3,
    cards: [
      "c4",
      "c9",
      "c14",
      "c19",
      "c24",
      "c29",
      "c34",
      "c39",
      "c44",
      "c49",
      "c54",
      "c59",
      "c5",
      "c10",
      "c15",
      "c20",
      "c25",
      "c30",
      "c35",
      "c40",
      "c45",
      "c50",
      "c55",
      "c60",
    ],
  },
  {
    id: "gilded-line",
    name: "Gilded Line",
    champion: 4,
    cards: [
      "c5",
      "c10",
      "c15",
      "c20",
      "c25",
      "c30",
      "c35",
      "c40",
      "c45",
      "c50",
      "c55",
      "c60",
      "c1",
      "c6",
      "c11",
      "c16",
      "c21",
      "c26",
      "c31",
      "c36",
      "c41",
      "c46",
      "c51",
      "c56",
    ],
  },
  {
    id: "cinder-wings",
    name: "Cinder Wings",
    champion: 5,
    cards: [
      "c1",
      "c6",
      "c11",
      "c16",
      "c21",
      "c26",
      "c31",
      "c36",
      "c41",
      "c46",
      "c51",
      "c56",
      "c2",
      "c7",
      "c12",
      "c17",
      "c22",
      "c27",
      "c32",
      "c37",
      "c42",
      "c47",
      "c52",
      "c57",
    ],
  },
];
/** 八级车轮战阶梯，逐级提高难度与生命。 */
export const GAUNTLET = [
  {
    level: 1,
    champion: 1,
    difficulty: "easy",
    title: "Ash Gate",
    lifeBonus: 0,
  },
  {
    level: 2,
    champion: 2,
    difficulty: "easy",
    title: "Copper Stair",
    lifeBonus: 1,
  },
  {
    level: 3,
    champion: 3,
    difficulty: "normal",
    title: "Salt Tower",
    lifeBonus: 2,
  },
  {
    level: 4,
    champion: 4,
    difficulty: "normal",
    title: "Thorn Court",
    lifeBonus: 3,
  },
  {
    level: 5,
    champion: 5,
    difficulty: "normal",
    title: "Star Ring",
    lifeBonus: 4,
  },
  {
    level: 6,
    champion: 0,
    difficulty: "hard",
    title: "Red Gallery",
    lifeBonus: 5,
  },
  {
    level: 7,
    champion: 2,
    difficulty: "hard",
    title: "Gilded Throne",
    lifeBonus: 7,
  },
  {
    level: 8,
    champion: 5,
    difficulty: "hard",
    title: "Ashen Crown",
    lifeBonus: 10,
  },
];
/** 十二个残局谜题的场面构造、提示与斩杀目标。 */
export const PUZZLES = [
  {
    id: 1,
    title: "Open Flame",
    enemyLife: 2,
    mana: 1,
    hand: [
      "c41",
    ],
    ownBoard: [

    ],
    enemyBoard: [

    ],
    hint: "A small flame can end a battle.",
  },
  {
    id: 2,
    title: "Tide in Two",
    enemyLife: 3,
    mana: 2,
    hand: [
      "c46",
    ],
    ownBoard: [

    ],
    enemyBoard: [

    ],
    hint: "Use your direct damage.",
  },
  {
    id: 3,
    title: "Root and Ruin",
    enemyLife: 4,
    mana: 3,
    hand: [
      "c51",
    ],
    ownBoard: [

    ],
    enemyBoard: [

    ],
    hint: "Spend your final crystal wisely.",
  },
  {
    id: 4,
    title: "Last Spark",
    enemyLife: 5,
    mana: 4,
    hand: [
      "c56",
    ],
    ownBoard: [],
    enemyBoard: [

    ],
    hint: "Every point of attack matters.",
  },
  {
    id: 5,
    title: "Quiet Crown",
    enemyLife: 3,
    mana: 1,
    hand: [
      "c41",
    ],
    ownBoard: [
      "c1",
    ],
    enemyBoard: [],
    hint: "Silence the defender.",
  },
  {
    id: 6,
    title: "Star Divide",
    enemyLife: 4,
    mana: 2,
    hand: [
      "c46",
    ],
    ownBoard: [
      "c3",
    ],
    enemyBoard: [],
    hint: "Use the board before the spell.",
  },
  {
    id: 7,
    title: "Briar Path",
    enemyLife: 6,
    mana: 1,
    hand: [
      "c41",
    ],
    ownBoard: [
      "c14",
    ],
    enemyBoard: [],
    hint: "Find a way around the Guard.",
  },
  {
    id: 8,
    title: "Falling Comet",
    enemyLife: 5,
    mana: 3,
    hand: [
      "c51",
    ],
    ownBoard: [
      "c1",
    ],
    enemyBoard: [

    ],
    hint: "Swift units can attack immediately.",
  },
  {
    id: 9,
    title: "Court Collapse",
    enemyLife: 5,
    mana: 2,
    hand: [
      "c46",
    ],
    ownBoard: [
      "c3",
    ],
    enemyBoard: [],
    hint: "Clear protection, then combine damage.",
  },
  {
    id: 10,
    title: "A Narrow Tide",
    enemyLife: 6,
    mana: 1,
    hand: [
      "c41",
    ],
    ownBoard: [
      "c14",
    ],
    enemyBoard: [

    ],
    hint: "Play your spell before the attack.",
  },
  {
    id: 11,
    title: "Ashes Remember",
    enemyLife: 8,
    mana: 3,
    hand: [
      "c51",
    ],
    ownBoard: [
      "c14",
    ],
    enemyBoard: [],
    hint: "Rally the adjacent line.",
  },
  {
    id: 12,
    title: "The Final Oath",
    enemyLife: 9,
    mana: 4,
    hand: [
      "c56",
    ],
    ownBoard: [
      "c14",
    ],
    enemyBoard: [],
    hint: "Sequence every action for lethal.",
  },
];
/** 依种子打乱冠军预组，保持对局可复现。 */
export function makeDeck(champion = 0, seed = champion + 19) {
  const deck = PREBUILT_DECKS[champion % PREBUILT_DECKS.length].cards;
  return new Random(seed).shuffle(deck);
}
/** 按稀有度权重抽取不重复的轮抽候选。 */
export function draftChoices(seed = 1, count = 3) {
  const random = new Random(seed);
  const pool = [...CARDS];
  const weight = { Common: 60, Rare: 27, Epic: 10, Legendary: 3 };
  const choices = [];
  while (choices.length < count && pool.length) {
    const total = pool.reduce((sum, card) => sum + weight[card.rarity], 0);
    let roll = random.next() * total;
    let selectedIndex = 0;
    for (let index = 0; index < pool.length; index += 1) {
      roll -= weight[pool[index].rarity];
      if (roll < 0) { selectedIndex = index; break; }
    }
    choices.push(pool.splice(selectedIndex, 1)[0]);
  }
  return choices;
}
/** 汇总轮抽卡牌并限制牌组容量。 */
export function buildDraftDeck(picks) {
  return picks.flat().map((card) => typeof card === 'string' ? card : card.id).slice(0, 24);
}
/** 估算费用曲线、身材与关键词的平均强度。 */
export function estimateDeckStrength(deck) {
  const cards = deck.map((id) => cardById(id)).filter(Boolean);
  if (!cards.length) return 0;
  const raw = cards.reduce((score, card) => {
    const body = (card.atk ?? 0) * 0.8 + (card.hp ?? 0) * 0.55;
    const keywords = card.keywords.length * 0.7;
    return score + card.cost + body + keywords;
  }, 0);
  return Number((raw / cards.length).toFixed(2));
}
/** 验证预组牌组长度及每一个引用 ID。 */
export function validateDeck(deck) {
  return deck.length === 24 && deck.every((id) => CARDS.some((card) => card.id === id));
}
/** 生成二十轮可复现的三选一候选。 */
export function createDraftRounds(seed = 1) {
  return Array.from({ length: 20 }, (_, round) => draftChoices(String(seed) + '-' + round, 3));
}
/** 返回全部预组牌组的引用错误列表。 */
export function auditDecks() {
  return PREBUILT_DECKS.flatMap((deck) => {
    const errors = [];
    if (deck.cards.length !== 24) errors.push(deck.name + ' has an invalid size');
    const missing = deck.cards.filter((id) => !cardById(id));
    if (missing.length) errors.push(deck.name + ' references missing cards');
    return errors;
  });
}
export const MODES = ['Quick Duel', 'Gauntlet', 'Draft', 'Puzzles', 'Collection', 'How to Play'];
