/** 六位原创冠军的称号、花色、技能原语、性格与战斗台词。 */
export const CHAMPIONS = [
  {
    id: 'mara',
    name: 'Mara Ashvow',
    title: 'The Ember Regent',
    suit: 'Ember',
    skill: 'Ignite',
    skillKey: 'damage',
    skillEffect: {
      primitive: 'damage',
      amount: 2,
      target: 'enemyHero',
    },
    personality: 'aggressive',
    quote: 'Let the last ember light the throne.',
    deck: 'Red Furnace March',
  },
  {
    id: 'neris',
    name: 'Neris Tidecall',
    title: 'Keeper of the Deep',
    suit: 'Tide',
    skill: 'Tide Echo',
    skillKey: 'draw',
    skillEffect: { primitive: 'draw', amount: 1 },
    personality: 'tactician',
    quote: 'The sea remembers every retreat.',
    deck: 'Echoes Below',
  },
  {
    id: 'briar',
    name: 'Briar Thorncrown',
    title: 'The Rooted Queen',
    suit: 'Thorn',
    skill: 'Rooted Guard',
    skillKey: 'armor',
    skillEffect: { primitive: 'armor', amount: 2 },
    personality: 'guardian',
    quote: 'Every step you take is already mine.',
    deck: 'The Green Court',
  },
  {
    id: 'oriel',
    name: 'Oriel Starfall',
    title: 'The Dusk Seer',
    suit: 'Star',
    skill: 'Star Veil',
    skillKey: 'ward',
    skillEffect: { primitive: 'ward', amount: 1 },
    personality: 'tactician',
    quote: 'The stars never light only one path.',
    deck: 'Dusk Prism',
  },
  {
    id: 'cassian',
    name: 'Cassian Goldoath',
    title: 'The Gilded Hand',
    suit: 'Neutral',
    skill: 'Royal Muster',
    skillKey: 'summon',
    skillEffect: { primitive: 'summon', tokenId: 'token-squire' },
    personality: 'guardian',
    quote: 'Order is not mercy. It is a choice.',
    deck: 'Gilded Line',
  },
  {
    id: 'vesper',
    name: 'Vesper Ashwing',
    title: 'The Cinder Hawk',
    suit: 'Ember',
    skill: 'Ashwing Strike',
    skillKey: 'heal',
    skillEffect: { primitive: 'heal', amount: 2 },
    personality: 'aggressive',
    quote: 'Even ash remembers how to fly.',
    deck: 'Cinder Wings',
  },
];

/** 以冠军 ID 查找数据，便于对局状态反查技能。 */
export function championById(id) {
  return CHAMPIONS.find((champion) => champion.id === id);
}

/** 以冠军索引安全读取冠军，越界时回退首位。 */
export function championAt(index) {
  const wrappedIndex = ((index % CHAMPIONS.length) + CHAMPIONS.length) % CHAMPIONS.length;
  return CHAMPIONS[wrappedIndex];
}

/** 获取冠军简介中可直接呈现的英文文本。 */
export function championSummary(champion) {
  return `${champion.title} · ${champion.skill} · ${champion.deck}`;
}

/** 按主题花色筛选冠军，用于冠军选择页。 */
export function championsBySuit(suit) {
  return CHAMPIONS.filter((champion) => champion.suit === suit);
}

/** 返回冠军技能的结构化原语定义。 */
export function championSkill(champion) {
  return { name: champion.skill, ...champion.skillEffect };
}
