/** ASHEN COURT 浏览器入口：模式路由、操作分派与逐帧战斗编排。 */

import { createGame, createPuzzleState } from './state.js';
import { drawFrame, drawAttackIndicator, hitboxes } from './render.js';
import {
  playCard,
  resolveAttack,
  endTurn,
  useHeroSkill,
  legalPlayTargets,
  legalAttackTargets,
  legalSkillTargets,
} from './rules.js';
import { CHAMPIONS } from './champions.js';
import { KEYWORDS } from './config.js';
import { CARDS, cardById } from './cards.js';
import { enumerateActions, rankActions, applyAction } from './ai.js';
import {
  GAUNTLET,
  PUZZLES,
  draftChoices,
  buildDraftDeck,
  makeDeck,
} from './decks.js';
import {
  drawTitleScreen,
  drawChampionScreen,
  drawGauntletScreen,
  drawDraftScreen,
  drawPuzzleList,
  drawCollection,
  drawRulesScreen,
  drawResultScreen,
} from './screens.js';
import { bindPointer, bindKeyboard, cardIndexFromKey } from './input.js';
import {
  initializeAudio,
  playSound,
  toggleMuted,
  startMusic,
} from './audio.js';
import {
  drawEffects,
  burst,
  emberBurst,
  frostBurst,
  healingBurst,
  deathBurst,
  damageNumber,
  healNumber,
  currentShake,
  shakeScreen,
  fireworks,
  showBanner,
  clearEffects,
  queueCardFlight,
  queueCardFlip,
} from './fx.js';
import { loadShot } from './shots.js';

const CANVAS_WIDTH = 1280;
const AI_DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard']);
const AI_DELAYS = Object.freeze([980, 520, 245]);
const ACTION_FEEDBACK_DELAY = 0.34;
const HAND_CARD_WIDTH = 108;
const HAND_CARD_HEIGHT = 158;
const UNIT_WIDTH = 108;
const UNIT_GAP = 15;
const BOARD_TOP_Y = 203;
const BOARD_BOTTOM_Y = 458;
const HERO_TOP = Object.freeze({ x: 70, y: 48, w: 320, h: 95 });
const HERO_BOTTOM = Object.freeze({ x: 70, y: 655, w: 320, h: 95 });

const canvas = document.querySelector('#game');
if (!canvas) throw new Error('The game canvas #game is required.');
const context = canvas.getContext('2d');
if (!context) throw new Error('A 2D canvas context is required.');

const ui = {
  screen: 'title',
  mode: 'Quick Duel',
  state: createGame(),
  champion: 0,
  gauntletChampion: 1,
  difficulty: 'normal',
  gauntlet: 0,
  puzzle: 0,
  solved: 0,
  solvedPuzzles: new Set(),
  picks: [],
  choices: [],
  draftRound: 0,
  draftRung: 0,
  selectedUnit: null,
  selectedCard: null,
  targetMode: false,
  targetKind: null,
  collectionSuit: 'All',
  hoveredCard: null,
  hoveredHit: null,
  aiAt: 0,
  aiSpeed: 1,
  lastTime: 0,
  finishedState: null,
  lastLogCount: 0,
  shotMode: false,
};

function nowMilliseconds() {
  return typeof performance === 'undefined' ? Date.now() : performance.now();
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function isPlayerTurn() {
  return ui.state.active === 0 && ui.state.winner === null;
}

function isBattleScreen() {
  return ui.screen === 'battle';
}

function clearSelection() {
  ui.selectedUnit = null;
  ui.selectedCard = null;
  ui.targetMode = false;
  ui.targetKind = null;
  ui.state.selectedUnit = null;
  ui.state.selected = null;
  ui.state.targetMode = false;
  ui.state.targets = [];
}

function resetBattleTransientState() {
  clearSelection();
  ui.aiAt = 0;
  ui.finishedState = null;
  ui.lastLogCount = ui.state.log.length;
  ui.hoveredCard = null;
}

function announce(title, detail = '', color = '#f2d492') {
  showBanner(title, detail, { color });
}

function startAmbientAudio() {
  initializeAudio();
  startMusic();
}

function chooseSeed(label) {
  const randomPart = Math.floor(Math.random() * 0xffffff).toString(16);
  return `${label}-${Date.now()}-${randomPart}`;
}

function validDifficulty(value) {
  return AI_DIFFICULTIES.includes(value) ? value : 'normal';
}

function selectedChampion(index) {
  return CHAMPIONS[clamp(index, 0, CHAMPIONS.length - 1)];
}

function setMode(mode) {
  ui.mode = mode;
  clearSelection();
}

function createBattleState(mode, champion, seed = chooseSeed(mode)) {
  return createGame(champion, mode, seed);
}

function replaceDraftDeck(state) {
  if (ui.picks.length !== 20) return;
  const firstTwenty = buildDraftDeck(ui.picks);
  const additional = firstTwenty.slice(0, 4);
  const orderedDeck = [...firstTwenty, ...additional];
  const player = state.players[0];
  player.hand = orderedDeck.slice(0, 3);
  player.deck = orderedDeck.slice(3);
}

function applyGauntletDeck(state, rungIndex) {
  const rung = GAUNTLET[rungIndex];
  if (!rung) return state;
  state.players[1].champion = rung.champion;
  state.players[1].deck = makeDeck(rung.champion, `${state.seed}:rung:${rungIndex}`);
  ui.difficulty = validDifficulty(rung.difficulty ?? 'normal');
  return state;
}

function applyDraftRung(state) {
  const rung = GAUNTLET[ui.draftRung];
  if (!rung) return state;
  state.players[1].champion = rung.champion;
  state.players[1].deck = makeDeck(rung.champion, `${state.seed}:draft-rung:${ui.draftRung}`);
  ui.difficulty = validDifficulty(rung.difficulty ?? 'normal');
  return state;
}

function beginBattle(mode, champion = ui.champion, options = {}) {
  setMode(mode);
  ui.champion = clamp(champion, 0, CHAMPIONS.length - 1);
  const seed = options.seed ?? chooseSeed(mode);
  ui.state = createBattleState(mode, ui.champion, seed);
  if (mode === 'Draft') replaceDraftDeck(ui.state);
  if (mode === 'Gauntlet') applyGauntletDeck(ui.state, ui.gauntlet);
  if (mode === 'Draft') applyDraftRung(ui.state);
  if (options.state) ui.state = options.state;
  ui.screen = 'battle';
  resetBattleTransientState();
  clearEffects();
  announce(mode.toUpperCase(), selectedChampion(ui.champion).name);
  playSound('turn');
  return ui.state;
}

function returnHome() {
  ui.screen = 'title';
  ui.aiAt = 0;
  ui.shotMode = false;
  clearSelection();
  clearEffects();
}

function enterChampionSelection(mode) {
  setMode(mode);
  ui.screen = 'champion';
}

function enterGauntlet() {
  setMode('Gauntlet');
  ui.gauntletChampion = ui.champion === GAUNTLET[0]?.champion
    ? (ui.champion + 1) % CHAMPIONS.length
    : ui.champion;
  ui.screen = 'gauntlet';
}

function enterDraft() {
  setMode('Draft');
  ui.picks = [];
  ui.draftRound = 0;
  ui.draftRung = 0;
  ui.champion = (GAUNTLET[0]?.champion + 1) % CHAMPIONS.length;
  ui.choices = draftChoices(chooseSeed('draft'));
  ui.screen = 'draft';
}

function enterPuzzles() {
  setMode('Puzzles');
  ui.screen = 'puzzles';
}

function enterCollection() {
  setMode('Collection');
  ui.screen = 'collection';
}

function enterRules() {
  setMode('How to Play');
  ui.screen = 'rules';
}

function startMode(mode) {
  if (mode === 'Quick Duel') return enterChampionSelection(mode);
  if (mode === 'Gauntlet') return enterGauntlet();
  if (mode === 'Draft') return enterDraft();
  if (mode === 'Puzzles') return enterPuzzles();
  if (mode === 'Collection') return enterCollection();
  if (mode === 'How to Play') return enterRules();
  return undefined;
}

function loadPuzzle(puzzle) {
  if (!puzzle) return false;
  ui.puzzle = puzzle.id;
  ui.state = createPuzzleState(puzzle, ui.champion);
  ui.state.players[1].life = puzzle.enemyLife;
  ui.screen = 'battle';
  ui.mode = 'Puzzles';
  resetBattleTransientState();
  clearEffects();
  announce(`TRIAL ${puzzle.id}`, puzzle.title, '#c69aff');
  return true;
}

function startPuzzleById(id) {
  const puzzle = PUZZLES.find((entry) => entry.id === id);
  if (!puzzle) return false;
  return loadPuzzle(puzzle);
}

function enterGauntletRung() {
  if (ui.gauntlet >= GAUNTLET.length) {
    ui.screen = 'result';
    ui.state.winner = 0;
    ui.state.rounds = 8;
    ui.state.totalDamage = ui.state.totalDamage ?? 0;
    ui.state.maximumDamage = ui.state.maximumDamage ?? 0;
    return;
  }
  const rung = GAUNTLET[ui.gauntlet];
  ui.champion = ui.gauntletChampion % CHAMPIONS.length;
  ui.difficulty = validDifficulty(rung.difficulty);
  beginBattle('Gauntlet', ui.champion, { seed: chooseSeed(`gauntlet-${ui.gauntlet}`) });
}

function startNextDraftChoice() {
  ui.draftRound = ui.picks.length;
  if (ui.picks.length < 20) {
    ui.choices = draftChoices(chooseSeed(`draft-${ui.draftRound}`));
  } else {
    ui.choices = [];
    announce('DRAFT COMPLETE', 'Twenty cards are ready for battle.');
  }
}

function pickDraftCard(card) {
  if (!card || ui.picks.length >= 20) return false;
  ui.picks.push(card);
  ui.draftRound = ui.picks.length;
  playSound('play');
  startNextDraftChoice();
  return true;
}

function isDraftReady() {
  return ui.picks.length === 20;
}

function beginDraftBattle() {
  if (!isDraftReady()) {
    playSound('error');
    return false;
  }
  ui.champion = ui.champion % CHAMPIONS.length;
  return beginBattle('Draft', ui.champion, { seed: chooseSeed('draft-battle') });
}

function getHandCard(index) {
  const id = ui.state.players[0].hand[index];
  return id ? cardById(id) : null;
}

function isAffordable(card) {
  return Boolean(card && ui.state.players[0].mana >= card.cost);
}

function unitBoardPoint(unit) {
  for (let side = 0; side < 2; side += 1) {
    const board = ui.state.players[side].board;
    const index = board.indexOf(unit);
    if (index < 0) continue;
    const start = 640 - (board.length * (UNIT_WIDTH + UNIT_GAP) - UNIT_GAP) / 2;
    return {
      x: start + index * (UNIT_WIDTH + UNIT_GAP),
      y: side === 0 ? BOARD_BOTTOM_Y : BOARD_TOP_Y,
      w: UNIT_WIDTH,
      h: 112,
      side,
    };
  }
  return null;
}

function heroPoint(side) {
  return side === 0 ? HERO_BOTTOM : HERO_TOP;
}

function targetPoint(target) {
  if (target.hero) return heroPoint(target.side);
  return unitBoardPoint(target);
}

function targetHitbox(target, action, index) {
  const point = targetPoint(target);
  if (!point) return null;
  return {
    id: `target-${target.hero ? `hero-${target.side}` : target.id}-${index}`,
    x: point.x - 4,
    y: point.y - 4,
    w: point.w + 8,
    h: point.h + 8,
    action,
    layer: 'target',
    priority: 90,
    target,
  };
}

function setTargetMode(kind, targets) {
  ui.targetMode = true;
  ui.targetKind = kind;
  ui.state.targetMode = true;
  ui.state.targets = targets.map((target) => {
    const point = targetPoint(target);
    return point ? { x: point.x, y: point.y, w: point.w, h: point.h } : null;
  }).filter(Boolean);
  announce('CHOOSE A TARGET', 'Press Escape to cancel.', '#d8ed9b');
}

function cancelTargeting() {
  if (!ui.targetMode && !ui.selectedUnit && ui.selectedCard === null) return false;
  clearSelection();
  playSound('click');
  return true;
}

function selectCard(index) {
  if (!isPlayerTurn() || !isBattleScreen()) return false;
  const card = getHandCard(index);
  if (!isAffordable(card)) {
    playSound('error');
    announce('NOT ENOUGH CRYSTALS', card?.name ?? 'Choose another card.', '#ff8a77');
    return false;
  }
  if (ui.targetMode) cancelTargeting();
  if (card.target) {
    ui.selectedCard = index;
    ui.state.selected = index;
    setTargetMode('card', legalPlayTargets(ui.state, 0, card));
    playSound('click');
    return true;
  }
  return playSelectedCard(index, null);
}

function playSelectedCard(index, target) {
  const card = getHandCard(index);
  if (!card) return false;
  const origin = handCardPosition(index, ui.state.players[0].hand.length);
  const before = captureBattleSnapshot();
  const success = playCard(ui.state, 0, index, target);
  if (!success) {
    playSound('error');
    return false;
  }
  queueCardFlight(card, {
    x: origin.x + HAND_CARD_WIDTH / 2,
    y: origin.y + HAND_CARD_HEIGHT / 2,
  }, {
    x: 640,
    y: target?.hero ? (target.side === 1 ? 150 : 700) : target ? 360 : 405,
  }, { duration: 0.46 });
  clearSelection();
  processBattleChanges(before);
  playSound(card.type === 'unit' ? 'summon' : 'play');
  spawnCardFeedback(card);
  if (ui.mode === 'Puzzles') evaluatePuzzlePosition(false);
  finishIfOver();
  return true;
}

function spawnCardFeedback(card) {
  if (card?.suit === 'Ember') emberBurst(640, 488, 22);
  else if (card?.suit === 'Tide') frostBurst(640, 488, 18);
  else if (card?.suit === 'Thorn') healingBurst(640, 488, 16);
  else {
    const color = card?.suit === 'Star' ? '#c69aff' : '#f2d492';
    burst(640, 488, color, 14, 'spark');
  }
}

function isLegalTarget(target, legalTargets) {
  return legalTargets.some((legal) => legal === target
    || (legal.hero && target?.hero && legal.side === target.side));
}

function chooseSpellTarget(target) {
  if (!ui.targetMode || ui.targetKind !== 'card' || ui.selectedCard === null) return false;
  const card = getHandCard(ui.selectedCard);
  if (!card || !isLegalTarget(target, legalPlayTargets(ui.state, 0, card))) {
    playSound('error');
    return false;
  }
  return playSelectedCard(ui.selectedCard, target);
}

function selectFriendlyUnit(unit) {
  if (!isPlayerTurn() || !unit || !unit.attackReady || unit.frozen) return false;
  ui.selectedUnit = unit;
  ui.state.selectedUnit = unit;
  const targets = legalAttackTargets(ui.state, 0, unit);
  setTargetMode('attack', targets);
  playSound('click');
  return true;
}

function attackTarget(unitOrHero, side) {
  if (!ui.selectedUnit || !isPlayerTurn()) return false;
  const target = unitOrHero?.hero ? unitOrHero : unitOrHero;
  const legalTargets = legalAttackTargets(ui.state, 0, ui.selectedUnit);
  if (!isLegalTarget(target, legalTargets)) {
    playSound('error');
    announce('GUARD BLOCKS THE WAY', 'Choose a legal target.', '#ff8a77');
    return false;
  }
  const attacker = ui.selectedUnit;
  const before = captureBattleSnapshot();
  const success = resolveAttack(ui.state, 0, attacker, target);
  clearSelection();
  if (success) {
    processBattleChanges(before);
    playSound('attack');
    const point = targetPoint(target);
    const source = targetPoint(attacker);
    if (point && source) {
      shakeScreen(5);
      damageNumber(attacker.attack, point.x + point.w / 2, point.y + 20);
    }
  }
  finishIfOver();
  return success;
}

function clickHero(target, side) {
  if (ui.targetMode && ui.targetKind === 'card') return chooseSpellTarget(target);
  if (ui.targetMode && ui.targetKind === 'attack') return attackTarget(target, side);
  if (side === 1 && ui.selectedUnit) return attackTarget(target, side);
  return false;
}

function clickUnit(unit, side) {
  if (ui.targetMode && ui.targetKind === 'card') return chooseSpellTarget(unit);
  if (ui.targetMode && ui.targetKind === 'attack') {
    if (side === 1) return attackTarget(unit, side);
    return cancelTargeting();
  }
  if (side === 0) return selectFriendlyUnit(unit);
  if (side === 1 && ui.selectedUnit) return attackTarget(unit, side);
  return false;
}

function useSkill() {
  if (!isPlayerTurn()) return false;
  const player = ui.state.players[0];
  if (player.mana < 2 || player.skillUsed) {
    playSound('error');
    return false;
  }
  const champion = selectedChampion(player.champion);
  const needsTarget = ['ward', 'heal'].includes(champion.skillEffect.primitive)
    && (champion.skillEffect.target === 'unit' || champion.skillEffect.target === 'ally');
  if (needsTarget) {
    ui.targetKind = 'skill';
    ui.targetMode = true;
    const targets = legalSkillTargets(ui.state, 0);
    setTargetMode('skill', targets);
    return true;
  }
  const before = captureBattleSnapshot();
  const success = useHeroSkill(ui.state, 0);
  if (success) {
    processBattleChanges(before);
    playSound('skill');
    burst(230, 700, '#c69aff', 20);
    finishIfOver();
  }
  return success;
}

function useSkillOnTarget(target) {
  if (!ui.targetMode || ui.targetKind !== 'skill') return false;
  const allowed = legalSkillTargets(ui.state, 0);
  if (!isLegalTarget(target, allowed)) {
    playSound('error');
    return false;
  }
  const before = captureBattleSnapshot();
  const success = useHeroSkill(ui.state, 0, target);
  clearSelection();
  if (success) {
    processBattleChanges(before);
    playSound('skill');
    const point = targetPoint(target);
    if (point) healingBurst(point.x + point.w / 2, point.y + point.h / 2);
  }
  finishIfOver();
  return success;
}

function dispatchSelectedTarget(target) {
  if (ui.targetKind === 'card') return chooseSpellTarget(target);
  if (ui.targetKind === 'attack') return attackTarget(target, target.hero ? target.side : target.owner);
  if (ui.targetKind === 'skill') return useSkillOnTarget(target);
  return false;
}

function endPlayerTurn() {
  if (!isPlayerTurn()) return false;
  if (ui.mode === 'Puzzles') {
    const solved = evaluatePuzzlePosition(true);
    if (!solved) failPuzzle();
    return solved;
  }
  clearSelection();
  endTurn(ui.state);
  ui.aiAt = nowMilliseconds() + aiDelay();
  playSound('turn');
  processLatestLogEvents();
  return true;
}

function aiDelay() {
  const difficultyIndex = AI_DIFFICULTIES.indexOf(ui.difficulty);
  return AI_DELAYS[difficultyIndex] / ui.aiSpeed;
}

function cycleAiSpeed() {
  ui.aiSpeed = ui.aiSpeed >= 2.8 ? 0.75 : ui.aiSpeed + 0.75;
  ui.aiSpeed = Math.round(ui.aiSpeed * 100) / 100;
  announce('AI ANIMATION SPEED', `${ui.aiSpeed.toFixed(2)}×`);
  playSound('click');
}

function chooseAiAction() {
  const actions = enumerateActions(ui.state, 1);
  if (actions.length === 0) return null;
  const personality = selectedChampion(ui.state.players[1].champion).personality ?? 'tactician';
  const seed = `${ui.state.seed}:${ui.state.turn}:${ui.state.log.length}:${ui.difficulty}`;
  const ranked = rankActions(ui.state, 1, actions, ui.difficulty, personality, seed);
  if (ui.difficulty === 'easy' && Math.random() < 0.24 && ranked.length > 1) {
    return ranked[ranked.length - 1].action;
  }
  return ranked[0]?.action ?? null;
}

function describeAiAction(action) {
  if (!action) return 'The rival considers its next move.';
  if (action.type === 'play') {
    const id = ui.state.players[1].hand[action.handIndex];
    return `Rival plays ${cardById(id)?.name ?? 'a card'}.`;
  }
  if (action.type === 'attack') return `${action.attacker.name} attacks.`;
  if (action.type === 'skill') return 'The rival uses its champion skill.';
  return 'The rival acts.';
}

function applyAiAction(action) {
  if (!action || ui.state.winner !== null) return false;
  const description = describeAiAction(action);
  if (action.type === 'play') {
    const cardId = ui.state.players[1].hand[action.handIndex];
    const card = cardById(cardId);
    if (card) queueCardFlip(card, 800, 100, { duration: 0.35 });
  }
  const before = captureBattleSnapshot();
  const success = applyAction(ui.state, 1, action);
  if (!success) return false;
  announce('RIVAL MOVE', description, '#d89ca0');
  processBattleChanges(before);
  processLatestLogEvents();
  return true;
}

function runOneAiStep(now) {
  if (!isBattleScreen() || ui.state.active !== 1 || ui.state.winner !== null) return;
  if (now < ui.aiAt) return;
  const action = chooseAiAction();
  if (action) {
    applyAiAction(action);
    ui.aiAt = now + aiDelay() * ACTION_FEEDBACK_DELAY;
    finishIfOver();
    return;
  }
  endTurn(ui.state);
  ui.aiAt = 0;
  announce('YOUR TURN', `${ui.state.players[0].mana} crystals available.`);
  playSound('turn');
  processLatestLogEvents();
}

function captureBattleSnapshot() {
  return {
    lives: ui.state.players.map((player) => player.life),
    armor: ui.state.players.map((player) => player.armor),
    units: ui.state.players.map((player) => player.board.map((unit) => ({
      id: unit.id,
      health: unit.health,
      shield: unit.shield,
      frozen: unit.frozen,
      keywords: [...unit.keywords],
    }))),
    logCount: ui.state.log.length,
  };
}

function findUnitById(id) {
  return ui.state.players.flatMap((player) => player.board).find((unit) => unit.id === id);
}

function processHeroLifeChanges(before) {
  before.lives.forEach((life, side) => {
    const difference = ui.state.players[side].life - life;
    if (difference < 0) {
      const playerPoint = side === 0 ? HERO_BOTTOM : HERO_TOP;
      damageNumber(-difference, playerPoint.x + 275, playerPoint.y + 45);
      shakeScreen(7);
      playSound('heroHit');
    } else if (difference > 0) {
      const playerPoint = side === 0 ? HERO_BOTTOM : HERO_TOP;
      healNumber(difference, playerPoint.x + 275, playerPoint.y + 45);
      healingBurst(playerPoint.x + 140, playerPoint.y + 45, 10);
      playSound('heal');
    }
    const armorDifference = ui.state.players[side].armor - before.armor[side];
    if (armorDifference > 0) playSound('shield');
  });
}

function processUnitChanges(before) {
  before.units.forEach((oldUnits, side) => {
    for (const oldUnit of oldUnits) {
      const current = findUnitById(oldUnit.id);
      const oldPoint = approximateUnitPoint(side, oldUnits, oldUnit.id);
      if (!current) {
        deathBurst(oldPoint.x, oldPoint.y);
        playSound('death');
        continue;
      }
      if (current.health < oldUnit.health) {
        damageNumber(oldUnit.health - current.health, oldPoint.x, oldPoint.y);
        burst(oldPoint.x, oldPoint.y, '#ff7d71', 10, 'spark');
        playSound('hit');
      }
      if (current.frozen && !oldUnit.frozen) {
        frostBurst(oldPoint.x, oldPoint.y);
        playSound('freeze');
      }
      if (current.shield !== oldUnit.shield && !current.shield) {
        sparkBurstAt(oldPoint.x, oldPoint.y, '#a8eaff');
      }
    }
  });
}

function sparkBurstAt(x, y, color) {
  burst(x, y, color, 10, 'spark');
  playSound('shield');
}

function approximateUnitPoint(side, units, id) {
  const index = Math.max(0, units.findIndex((unit) => unit.id === id));
  const start = 640 - (units.length * (UNIT_WIDTH + UNIT_GAP) - UNIT_GAP) / 2;
  return {
    x: start + index * (UNIT_WIDTH + UNIT_GAP) + UNIT_WIDTH / 2,
    y: (side === 0 ? BOARD_BOTTOM_Y : BOARD_TOP_Y) + 55,
  };
}

function processSummons(before) {
  before.units.forEach((oldUnits, side) => {
    const oldIds = new Set(oldUnits.map((unit) => unit.id));
    ui.state.players[side].board.forEach((unit, index) => {
      if (oldIds.has(unit.id)) return;
      const x = 640 + (index - ui.state.players[side].board.length / 2) * 105;
      const y = side === 0 ? BOARD_BOTTOM_Y + 50 : BOARD_TOP_Y + 50;
      burst(x, y, unit.suit === 'Ember' ? '#ff7048' : '#f2d492', 18);
    });
  });
}

function processBattleChanges(before) {
  processHeroLifeChanges(before);
  processUnitChanges(before);
  processSummons(before);
}

function soundForLog(message) {
  const text = String(message).toLowerCase();
  if (text.includes('draw')) return 'draw';
  if (text.includes('played')) return 'play';
  if (text.includes('fatigue')) return 'heroHit';
  if (text.includes('frozen')) return 'freeze';
  if (text.includes('healed') || text.includes('heal')) return 'heal';
  if (text.includes('shield') || text.includes('ward')) return 'shield';
  if (text.includes('skill')) return 'skill';
  if (text.includes('attack')) return 'attack';
  if (text.includes('died') || text.includes('destroyed')) return 'death';
  return null;
}

function processLatestLogEvents() {
  const log = ui.state.log ?? [];
  const newEntries = log.slice(ui.lastLogCount);
  for (const message of newEntries) {
    const sound = soundForLog(message);
    if (sound) playSound(sound, 0.7);
  }
  ui.lastLogCount = log.length;
}

function evaluatePuzzlePosition(endingTurn) {
  if (ui.mode !== 'Puzzles') return false;
  if (ui.state.players[1].life <= 0 || ui.state.winner === 0) {
    ui.state.winner = 0;
    ui.state.phase = 'result';
    finishBattle();
    return true;
  }
  if (endingTurn) return false;
  return false;
}

function failPuzzle() {
  if (ui.state.winner === 0) return false;
  ui.state.winner = 1;
  ui.state.phase = 'result';
  finishBattle();
  announce('THE LINE HOLDS', 'Reset this trial and search for lethal.');
  return true;
}

function updateProgressForResult() {
  if (ui.mode === 'Gauntlet' && ui.state.winner === 0) {
    ui.gauntlet = Math.min(GAUNTLET.length, ui.gauntlet + 1);
  }
  if (ui.mode === 'Puzzles' && ui.state.winner === 0) {
    ui.solvedPuzzles.add(ui.puzzle);
    ui.solved = ui.solvedPuzzles.size;
  }
  if (ui.mode === 'Draft' && ui.state.winner === 0) {
    ui.draftRung = Math.min(GAUNTLET.length, ui.draftRung + 1);
  }
}

function finishBattle() {
  if (!isBattleScreen() || ui.state.winner === null || ui.finishedState === ui.state) return false;
  ui.finishedState = ui.state;
  ui.state.phase = 'result';
  ui.screen = 'result';
  ui.aiAt = 0;
  clearSelection();
  updateProgressForResult();
  if (ui.state.winner === 0) {
    fireworks(640, 278);
    playSound('victory');
  } else {
    playSound('defeat');
  }
  processLatestLogEvents();
  return true;
}

function finishIfOver() {
  if (ui.state.winner !== null) return finishBattle();
  if (ui.state.players.some((player) => player.life <= 0)) {
    ui.state.winner = ui.state.players[0].life <= 0 ? 1 : 0;
    ui.state.phase = 'result';
    return finishBattle();
  }
  return false;
}

function restartCurrentMode() {
  if (ui.mode === 'Puzzles') {
    if (ui.state.winner === 0) {
      ui.screen = 'puzzles';
      return true;
    }
    return startPuzzleById(ui.puzzle);
  }
  if (ui.mode === 'Gauntlet') {
    if (ui.state.winner === 0 && ui.gauntlet >= GAUNTLET.length) {
      ui.screen = 'gauntlet';
      return true;
    }
    return enterGauntletRung();
  }
  if (ui.mode === 'Draft') {
    if (ui.draftRung >= GAUNTLET.length && ui.state.winner === 0) {
      returnHome();
      announce('DRAFT GAUNTLET CLEARED', 'Your drafted deck conquered every rival.');
      return true;
    }
    return beginBattle('Draft', ui.champion, { seed: chooseSeed(`draft-rung-${ui.draftRung}`) });
  }
  return beginBattle('Quick Duel', ui.champion);
}

function leaveResult() {
  if (ui.mode === 'Puzzles') {
    ui.screen = 'puzzles';
    return;
  }
  if (ui.mode === 'Gauntlet') {
    ui.screen = 'gauntlet';
    return;
  }
  returnHome();
}

function surrender() {
  if (!isPlayerTurn()) return false;
  ui.state.winner = 1;
  ui.state.phase = 'result';
  return finishBattle();
}

function getBattleActionCallbacks() {
  return {
    end: endPlayerTurn,
    skill: useSkill,
    surrender,
    speed: cycleAiSpeed,
    speedLabel: `${ui.aiSpeed.toFixed(2)}×`,
    card: selectCard,
    unit: (unit, side) => unit?.hero ? clickHero(unit, side) : clickUnit(unit, side),
  };
}

function handCardPosition(index, count) {
  const fanWidth = Math.min(920, 128 + Math.max(0, count - 1) * 116);
  const step = count > 1 ? fanWidth / (count - 1) : 0;
  const x = 640 - fanWidth / 2 + step * index;
  const offset = index - (count - 1) / 2;
  return {
    x: x - HAND_CARD_WIDTH / 2,
    y: 586 + Math.abs(offset) * 2.5,
  };
}

function addTargetHitboxes(hits) {
  if (!ui.targetMode) return;
  const targets = currentTargetList();
  targets.forEach((target, index) => {
    const box = targetHitbox(target, () => dispatchSelectedTarget(target), index);
    if (box) hits.push(box);
  });
}

function currentTargetList() {
  if (ui.targetKind === 'card' && ui.selectedCard !== null) {
    const card = getHandCard(ui.selectedCard);
    return card ? legalPlayTargets(ui.state, 0, card) : [];
  }
  if (ui.targetKind === 'attack' && ui.selectedUnit) {
    return legalAttackTargets(ui.state, 0, ui.selectedUnit);
  }
  if (ui.targetKind === 'skill') return legalSkillTargets(ui.state, 0);
  return [];
}

function battleHitboxes() {
  const hits = [...hitboxes];
  addTargetHitboxes(hits);
  return hits;
}

function handleTargetHit(hit) {
  if (hit?.target) return dispatchSelectedTarget(hit.target);
  return false;
}

function activateHit(hit, event) {
  if (!hit) return;
  startAmbientAudio();
  playSound('click');
  if (ui.targetMode && hit.target) {
    handleTargetHit(hit);
    return;
  }
  if (typeof hit.action === 'function') hit.action(event);
}

function playHoverSound(hit, previous) {
  const nextId = hit?.id ?? hit?.card?.id ?? hit?.action;
  const previousId = previous?.id ?? previous?.card?.id ?? previous?.action;
  if (nextId !== previousId && hit) playSound('hover', 0.5);
}

function updateHoveredHit(hit) {
  ui.hoveredHit = hit;
  ui.hoveredCard = hit?.card ?? null;
  if (ui.screen === 'champion' && hit?.id?.startsWith('champion-')) {
    const championIndex = Number(hit.id.slice('champion-'.length));
    if (Number.isInteger(championIndex) && CHAMPIONS[championIndex]) ui.champion = championIndex;
  }
  if (ui.screen === 'battle' && hit?.card) {
    const index = ui.state.players[0].hand.findIndex((id) => id === hit.card.id);
    if (index >= 0) ui.state.selected = index;
  } else if (ui.screen === 'battle' && !ui.targetMode) {
    ui.state.selected = null;
  }
}

function drawTitleScreenFrame() {
  const counts = {
    cards: CARDS.length,
    champions: CHAMPIONS.length,
    keywords: KEYWORDS.length,
    modes: 6,
    rungs: GAUNTLET.length,
    puzzles: PUZZLES.length,
  };
  drawTitleScreen(context, hitboxes, {
    quick: () => startMode('Quick Duel'),
    gauntlet: () => startMode('Gauntlet'),
    draft: () => startMode('Draft'),
    puzzles: () => startMode('Puzzles'),
    collection: () => startMode('Collection'),
    rules: () => startMode('How to Play'),
  }, counts);
}

function drawChampionScreenFrame() {
  drawChampionScreen(
    context,
    hitboxes,
    (index) => {
      if (index === null) returnHome();
      else {
        ui.champion = index;
        playSound('click');
      }
    },
    ui.mode,
    ui.difficulty,
    (difficulty) => {
      ui.difficulty = validDifficulty(difficulty);
      playSound('click');
    },
    ui.champion,
    (index) => beginBattle(ui.mode, index),
  );
}

function drawGauntletScreenFrame() {
  drawGauntletScreen(context, hitboxes, ui.gauntlet, (continueRun) => {
    if (continueRun && ui.gauntlet >= GAUNTLET.length) returnHome();
    else if (continueRun) enterGauntletRung();
    else returnHome();
  });
}

function drawDraftScreenFrame() {
  drawDraftScreen(
    context,
    hitboxes,
    ui.choices,
    ui.picks,
    pickDraftCard,
    beginDraftBattle,
    returnHome,
  );
}

function drawPuzzleScreenFrame() {
  drawPuzzleList(context, hitboxes, ui.solvedPuzzles, loadPuzzle, returnHome);
}

function drawCollectionScreenFrame() {
  drawCollection(
    context,
    hitboxes,
    ui.collectionSuit,
    (suit) => {
      ui.collectionSuit = suit;
    },
    returnHome,
    ui.hoveredCard,
  );
}

function drawRulesScreenFrame() {
  drawRulesScreen(context, hitboxes, returnHome);
}

function drawResultScreenFrame(now) {
  const won = ui.state.winner === 0;
  drawResultScreen(
    context,
    hitboxes,
    won,
    ui.state,
    restartCurrentMode,
    leaveResult,
    now / 1000,
  );
}

function drawNonBattleScreen(now) {
  hitboxes.length = 0;
  if (ui.screen === 'title') return drawTitleScreenFrame();
  if (ui.screen === 'champion') return drawChampionScreenFrame();
  if (ui.screen === 'gauntlet') return drawGauntletScreenFrame();
  if (ui.screen === 'draft') return drawDraftScreenFrame();
  if (ui.screen === 'puzzles') return drawPuzzleScreenFrame();
  if (ui.screen === 'collection') return drawCollectionScreenFrame();
  if (ui.screen === 'rules') return drawRulesScreenFrame();
  if (ui.screen === 'result') return drawResultScreenFrame(now);
}

function drawAttackPreview() {
  const attacker = ui.selectedUnit ?? (ui.shotMode ? ui.state.selectedUnit : null);
  if (!attacker) return;
  const point = unitBoardPoint(attacker);
  if (!point) return;
  const targets = legalAttackTargets(ui.state, 0, attacker);
  const target = targets.find((entry) => entry.keywords?.includes('Guard')) ?? targets[0];
  if (!target) return;
  const targetPosition = targetPoint(target);
  if (!targetPosition) return;
  drawAttackIndicator(
    point.x + point.w / 2,
    point.y + 18,
    targetPosition.x + targetPosition.w / 2,
    targetPosition.y + targetPosition.h / 2,
  );
}

function drawBattleScreen() {
  drawFrame(ui.state, 'battle', getBattleActionCallbacks());
  drawAttackPreview();
  if (ui.targetMode) {
    ui.state.targetMode = true;
  }
}

function applyCanvasShake(now) {
  const strength = currentShake();
  if (strength <= 0) {
    canvas.style.transform = '';
    return;
  }
  const scale = canvas.clientWidth / CANVAS_WIDTH;
  const offsetX = Math.sin(now * 0.093) * strength * scale;
  const offsetY = Math.cos(now * 0.079) * strength * 0.55 * scale;
  canvas.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
}

function updatePuzzleResult() {
  if (ui.mode !== 'Puzzles' || ui.state.winner === null) return;
  if (ui.state.winner === 0) evaluatePuzzlePosition(false);
  else finishBattle();
}

function renderFrame(now) {
  const delta = ui.lastTime ? (now - ui.lastTime) / 1000 : 0;
  ui.lastTime = now;
  if (isBattleScreen()) {
    drawBattleScreen();
    runOneAiStep(now);
    updatePuzzleResult();
    finishIfOver();
  } else {
    drawNonBattleScreen(now);
  }
  applyCanvasShake(now);
  drawEffects(context, delta, now / 1000);
  requestAnimationFrame(renderFrame);
}

function handleGlobalKey(key) {
  if (key === 'm') {
    const muted = toggleMuted();
    if (!muted) startAmbientAudio();
    announce(muted ? 'SOUND MUTED' : 'SOUND RESTORED');
    return true;
  }
  if (key === 'escape') {
    if (cancelTargeting()) return true;
    if (ui.screen === 'champion' || ui.screen === 'gauntlet' || ui.screen === 'draft'
      || ui.screen === 'puzzles' || ui.screen === 'collection' || ui.screen === 'rules') {
      returnHome();
      return true;
    }
  }
  return false;
}

function handleBattleKey(key, number) {
  if (!isBattleScreen() || !isPlayerTurn()) return false;
  if (key === ' ' || key === 'spacebar') return endPlayerTurn();
  if (key === 'enter') {
    if (ui.targetMode) {
      const firstTarget = currentTargetList()[0];
      return firstTarget ? dispatchSelectedTarget(firstTarget) : cancelTargeting();
    }
    if (ui.selectedUnit) {
      const firstTarget = legalAttackTargets(ui.state, 0, ui.selectedUnit)[0];
      return firstTarget ? attackTarget(firstTarget, firstTarget.side) : cancelTargeting();
    }
    return false;
  }
  const cardIndex = number ?? cardIndexFromKey(key, ui.state.players[0].hand.length);
  if (cardIndex !== null && cardIndex !== undefined) return selectCard(cardIndex);
  return false;
}

function handleChampionKey(number) {
  if (ui.screen !== 'champion' || number === null) return false;
  const championIndex = number - 1;
  if (championIndex < 0 || championIndex >= CHAMPIONS.length) return false;
  ui.champion = championIndex;
  return true;
}

function handleResultKey(key) {
  if (ui.screen !== 'result') return false;
  if (key === 'enter') return restartCurrentMode();
  return false;
}

function handleKeyboardEvent(event) {
  const { key, number } = event;
  if (event.repeat && key !== 'm') return;
  startAmbientAudio();
  if (handleGlobalKey(key)) return;
  if (handleChampionKey(number)) return;
  if (ui.screen === 'champion' && key === 'enter') {
    beginBattle(ui.mode, ui.champion);
    return;
  }
  if (handleBattleKey(key, number)) return;
  handleResultKey(key);
}

function bindGameInput() {
  bindPointer(
    canvas,
    () => isBattleScreen() ? battleHitboxes() : hitboxes,
    activateHit,
    (hit, previous) => {
      playHoverSound(hit, previous);
      updateHoveredHit(hit);
    },
    { activateOn: 'down' },
  );
  bindKeyboard(handleKeyboardEvent);
}

function initializeShotMode() {
  const shot = loadShot();
  if (!shot) return false;
  ui.state = shot.state;
  ui.screen = shot.screen;
  ui.mode = shot.state.mode;
  ui.shotMode = true;
  ui.champion = shot.state.players[0].champion;
  ui.finishedState = shot.screen === 'result' ? shot.state : null;
  if (shot.screen === 'battle') {
    ui.selectedUnit = shot.state.players[0].board[shot.state.shotAttackerIndex] ?? null;
    shot.state.selectedUnit = ui.selectedUnit;
    if (ui.selectedUnit) {
      ui.targetMode = true;
      ui.targetKind = 'attack';
      const guard = legalAttackTargets(shot.state, 0, ui.selectedUnit)
        .find((target) => target.keywords?.includes('Guard'));
      const point = guard ? targetPoint(guard) : null;
      if (point) {
        shot.state.targetMode = true;
        shot.state.targets = [{ x: point.x, y: point.y, w: point.w, h: point.h }];
      }
    }
  }
  return true;
}

function initializeGame() {
  bindGameInput();
  initializeShotMode();
  requestAnimationFrame(renderFrame);
}

initializeGame();
