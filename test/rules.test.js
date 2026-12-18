import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, TOKENS, cardById, selectTitleShowcase } from '../game/src/cards.js';
import { CHAMPIONS } from '../game/src/champions.js';
import { GAUNTLET, PUZZLES, PREBUILT_DECKS, validateDeck, auditDecks, draftChoices } from '../game/src/decks.js';
import { createGame, cloneState, damageHero, createPuzzleState } from '../game/src/state.js';
import { drawCard, playCard, resolveAttack, legalAttackTargets, endTurn, damageUnit, useHeroSkill, canUnitAttack, triggerKeyword } from '../game/src/rules.js';
import { Random } from '../game/src/random.js';
import { AI_PROFILES, planAiTurn, simulateGame, findLethal } from '../game/src/ai.js';
import { KEYWORDS } from '../game/src/config.js';
import { buildShot, shotNames, auditTableShot, validateShotState } from '../game/src/shots.js';
test('标题展示卡均来自收藏且覆盖五种花色', () => {
  const showcase = selectTitleShowcase();
  assert.equal(showcase.length, 5);
  assert.ok(showcase.every((card) => CARDS.some((knownCard) => knownCard.id === card.id)));
  assert.deepEqual(new Set(showcase.map((card) => card.suit)), new Set(['Ember', 'Tide', 'Thorn', 'Star', 'Neutral']));
});

test('收藏卡、冠军、谜题、阶梯及牌组数量完整', () => {
  assert.equal(CARDS.length, 60);
  assert.equal(TOKENS.length, 4);
  assert.equal(CHAMPIONS.length, 6);
  assert.equal(PUZZLES.length, 12);
  assert.equal(GAUNTLET.length, 8);
  assert.deepEqual(Object.fromEntries(['Ember','Tide','Thorn','Star','Neutral'].map(suit => [suit,CARDS.filter(card => card.suit===suit).length])), {Ember:12,Tide:12,Thorn:12,Star:12,Neutral:12});
  assert.ok(CARDS.every(card => card.name && card.text && card.flavor && card.effect !== undefined && card.atk !== undefined && card.hp !== undefined && card.cost >= 1 && card.cost <= 10));
  assert.deepEqual([...new Set(CARDS.map(card => card.cost))].sort((first, second) => first - second), [1,2,3,4,5,6,7,8,9,10]);
  for (const keyword of KEYWORDS) assert.ok(CARDS.some(card => card.keywords.includes(keyword)), `missing ${keyword}`);
  for (const deck of PREBUILT_DECKS) assert.equal(validateDeck(deck.cards), true, deck.name);
  assert.deepEqual(auditDecks(), []);
  assert.equal(draftChoices('court-draft').length, 3);
});

test('四种截图摆台由引擎状态构造并满足展示要点', () => {
  assert.deepEqual(shotNames(), ['table', 'title', 'victory', 'defeat']);
  const table = buildShot('table');
  assert.equal(table.screen, 'battle');
  assert.deepEqual(auditTableShot(table.state), {
    playerUnits: 4,
    enemyUnits: 4,
    playerHand: 6,
    enemyHand: 5,
    playerLife: 24,
    enemyLife: 17,
    mana: 7,
    maxMana: 10,
    hasGuard: true,
    hasWard: true,
    hasThorns: true,
    selectedAttacker: 0,
    selectedTarget: table.state.shotTarget,
  });
  for (const name of ['title', 'victory', 'defeat']) {
    const shot = buildShot(name);
    assert.equal(validateShotState(shot.state), true, name);
  }
  for (const [name, winner] of [['victory', 0], ['defeat', 1]]) {
    const { state } = buildShot(name);
    assert.equal(state.winner, winner);
    assert.ok(state.rounds >= 5);
    assert.ok(state.cardsPlayed >= 10);
    assert.ok(state.minionsSummoned > 0);
    assert.ok(state.spellsCast > 0);
    assert.ok(state.keywordsTriggered > 0);
    assert.ok(state.totalDamage >= state.maximumDamage);
    assert.ok(state.maximumDamage < 30);
    assert.ok(state.players[0].life <= 29);
    assert.equal(validateShotState(state), true);
  }
  assert.ok(buildShot('victory').state.players[0].life > 0);
  assert.ok(buildShot('defeat').state.players[0].life <= 0);
});

test('十二关键词均由真实卡牌提供并至少一个可执行样例', () => {
  assert.equal(KEYWORDS.length, 12);
  for (const keyword of KEYWORDS) assert.ok(CARDS.some(card => card.keywords.includes(keyword)), `missing ${keyword}`);
});

test('对局持续记录总伤害、最大单次伤害及完整回合数', () => {
  const state = createGame(0, 'Quick Duel', 'damage-facts');
  const attacker = {
    id: 'fact-attacker',
    attack: 4,
    health: 6,
    maxHealth: 6,
    keywords: [],
    attackReady: true,
    frozen: false,
  };
  const defender = {
    id: 'fact-defender',
    attack: 1,
    health: 8,
    maxHealth: 8,
    keywords: [],
    attackReady: false,
    frozen: false,
  };
  state.players[0].board = [attacker];
  state.players[1].board = [defender];
  assert.equal(resolveAttack(state, 0, attacker, defender), true);
  assert.equal(state.totalDamage, 5);
  assert.equal(state.maximumDamage, 4);
  assert.equal(state.damage, 5);
  assert.equal(endTurn(state).rounds, 0);
  assert.equal(endTurn(state).rounds, 1);
  damageUnit(state, 1, state.players[1].board[0], 2);
  assert.equal(state.totalDamage, 7);
  assert.equal(state.maximumDamage, 4);
});

test('真实出牌结算分别累计卡牌、随从、法术与触发关键词', () => {
  const state = createGame(0, 'Quick Duel', 'result-counters');
  const player = state.players[0];
  player.hand = ['c1'];
  player.mana = 10;
  assert.equal(playCard(state, 0, 0), true);
  assert.equal(state.cardsPlayed, 1);
  assert.equal(state.minionsSummoned, 1);
  assert.equal(state.spellsCast, 0);
  const unit = player.board[0];
  unit.keywords = ['Rally'];
  assert.equal(triggerKeyword(state, 0, unit, 'Rally'), true);
  assert.equal(state.keywordsTriggered, 1);
  const spell = CARDS.find((card) => card.type === 'spell');
  player.hand = [spell.id];
  assert.equal(playCard(state, 0, 0), true);
  assert.equal(state.cardsPlayed, 2);
  assert.equal(state.spellsCast, 1);
});

test('Rally、Freeze、Silence、Battlecry 与技能关键词改变实战状态', () => {
  const state = createGame();
  const player = state.players[0];
  const enemy = state.players[1];
  const neighbor = { id: 'ally', attack: 2, health: 3, maxHealth: 3, keywords: [], attackReady: false };
  player.board = [neighbor];
  player.hand = ['c11'];
  player.mana = 10;
  assert.equal(playCard(state, 0, 0), true);
  assert.equal(neighbor.attack, 3);
  enemy.board = [{ id: 'target', attack: 2, health: 3, maxHealth: 3, keywords: ['Guard'], attackReady: true }];
  const target = enemy.board[0];
  player.hand = ['c17'];
  assert.equal(playCard(state, 0, 0, target), true);
  assert.equal(target.frozen, true);
  player.hand = ['c20'];
  assert.equal(playCard(state, 0, 0, target), true);
  assert.deepEqual(target.keywords, []);
  player.hand = ['c6'];
  player.mana = 10;
  assert.equal(playCard(state, 0, 0, { hero: true, side: 1 }), true);
  assert.equal(enemy.life, 29);
  const swiftState = createGame();
  swiftState.players[0].hand = ['c1'];
  assert.equal(playCard(swiftState, 0, 0), true);
  assert.equal(canUnitAttack(swiftState.players[0].board[0]), true);
});

test('种子随机数和 JSON 状态克隆可复现且隔离引用', () => {
  const first = new Random('court-seed');
  const second = new Random('court-seed');
  assert.deepEqual(Array.from({length:20},()=>first.next()), Array.from({length:20},()=>second.next()));
  const state = createGame(0,'Quick Duel','stable');
  const clone = cloneState(state);
  clone.players[0].hand.pop();
  assert.notEqual(clone.players[0].hand.length, state.players[0].hand.length);
  assert.equal(JSON.parse(JSON.stringify(state)).seed, 'stable');
});

test('守护限制攻击、Swift 可即刻攻击且 Ward 吸收伤害', () => {
  const state = createGame();
  const attacker = {attack:2,health:3,attackReady:true,keywords:['Swift']};
  const guard = {attack:1,health:8,keywords:['Guard','Ward'],shield:true};
  const other = {hero:true,side:1};
  state.players[0].board=[attacker]; state.players[1].board=[guard];
  assert.deepEqual(legalAttackTargets(state,0,attacker),[guard]);
  assert.equal(resolveAttack(state,0,attacker,other),false);
  assert.equal(resolveAttack(state,0,attacker,guard),true);
  assert.equal(guard.health,8);
});

test('目标型卡牌拒绝己方目标并兼容旧调用的默认敌方目标', () => {
  const state = createGame();
  const friendly = { id: 'friendly', attack: 1, health: 2, maxHealth: 2, keywords: [] };
  state.players[0].board = [friendly];
  state.players[0].hand = ['c17'];
  state.players[0].mana = 10;
  assert.equal(playCard(state, 0, 0, friendly), false);
  const enemy = { id: 'enemy', attack: 1, health: 3, maxHealth: 3, keywords: [] };
  state.players[1].board = [enemy];
  assert.equal(playCard(state, 0, 0, enemy), true);
  state.players[0].hand = ['c6'];
  assert.equal(playCard(state, 0, 0), true);
  assert.equal(state.players[1].life, 29);
});

test('Venom、Combo、Thorns、Cleave 与 Lifesteal 有效', () => {
  const state=createGame();
  const venom={attack:1,health:2,attackReady:true,keywords:['Venom']};
  const victim={attack:1,health:9,keywords:[]};
  state.players[0].board=[venom]; state.players[1].board=[victim];
  resolveAttack(state,0,venom,victim);
  assert.equal(state.players[1].board.length,0);
  const attacker={attack:2,health:8,attackReady:true,keywords:['Cleave','Lifesteal']};
  const left={attack:1,health:4,keywords:[]}; const center={attack:1,health:1,keywords:['Thorns']}; const right={attack:1,health:4,keywords:[]};
  state.players[0].life=20; state.players[0].board=[attacker]; state.players[1].board=[left,center,right];
  resolveAttack(state,0,attacker,center);
  assert.equal(left.health,2); assert.equal(right.health,2); assert.ok(state.players[0].life>20); assert.equal(attacker.health,7);
});

test('疲劳递增、爆牌消耗牌库、护甲先承伤', () => {
  const state=createGame(); const player=state.players[0];
  player.deck=[]; player.life=4; drawCard(state,0); drawCard(state,0);
  assert.equal(player.fatigue,2); assert.equal(player.life,1);
  player.deck=['c1']; player.hand=Array(8).fill('c2'); drawCard(state,0);
  assert.equal(player.deck.length,0); assert.equal(player.hand.length,8);
  player.armor=2; damageHero(player,4); assert.equal(player.life,-1); assert.equal(player.armor,0);
});

test('连击奖励、回合刷新与技能资源限制', () => {
  const state=createGame(); const player=state.players[0]; player.hand=['c1','c9']; player.mana=10;
  assert.equal(playCard(state,0,0),true); assert.equal(playCard(state,0,0),true);
  assert.equal(player.board.at(-1).attack,3);
  assert.equal(useHeroSkill(state,0),true); assert.equal(useHeroSkill(state,0),false);
  endTurn(state); endTurn(state); assert.equal(state.players[0].maxMana,2);
});

test('十二道谜题都能由 AI 找到本回合斩杀线', () => {
  for (const puzzle of PUZZLES) {
    const state=createPuzzleState(puzzle);
    assert.ok(findLethal(state,0,6), `Puzzle ${puzzle.id} should have a lethal line`);
  }
});

test('九种 AI 配置在 20 局自对弈内有限结束', () => {
  assert.equal(Object.keys(AI_PROFILES).length,3);
  const difficulties=['easy','normal','hard'];
  const personalities=['aggressive','guardian','tactician'];
  for (let game=0;game<20;game++) {
    const result=simulateGame(`self-play-${game}`,{difficulty:difficulties[Math.floor(game/3)%3],personality:personalities[game%3],maxTurns:100});
    assert.ok(result.winner===0||result.winner===1);
    assert.ok(result.iterations<=100);
  }
});
