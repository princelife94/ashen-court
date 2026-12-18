/** 非战斗界面的 Canvas 屏幕集合，所有文案使用英文。 */
import { CHAMPIONS } from './champions.js';
import { selectTitleShowcase } from './cards.js';
import { GAUNTLET, PUZZLES } from './decks.js';
import { SUITS, RARITY, KEYWORD_RULES, DIFFICULTIES } from './config.js';
import { drawCard, drawSuit, drawChampionPortrait } from './render.js';

const palette = { ink: '#17151e', panel: '#302b37', gold: '#f2d492', paper: '#d7cbb7', muted: '#aaa0a0' };
function rounded(ctx, x, y, w, h, color, radius = 14) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}
function label(ctx, value, x, y, size = 24, color = palette.paper, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}
function background(ctx, title, subtitle) {
  const gradient = ctx.createLinearGradient(0, 0, 1280, 800);
  gradient.addColorStop(0, '#15131c');
  gradient.addColorStop(0.55, '#28232c');
  gradient.addColorStop(1, '#17151e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 800);
  label(ctx, title, 640, 82, 46, palette.gold, 'center', 700);
  label(ctx, subtitle, 640, 119, 17, palette.muted, 'center', 400);
}
function addButton(ctx, hits, title, x, y, w, action, emphasis = false) {
  rounded(ctx, x, y, w, 48, emphasis ? '#c39553' : '#393340');
  label(ctx, title, x + w / 2, y + 31, 18, emphasis ? '#211a20' : palette.paper, 'center');
  hits.push({ x, y, w, h: 48, action });
}

function outlinedPanel(ctx, x, y, width, height, color, fill = palette.panel) {
  rounded(ctx, x, y, width, height, fill, 16);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
}

function drawDivider(ctx, x1, y1, x2, y2, color = 'rgba(242,212,146,0.34)') {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawSuitOrnament(ctx, suit, x, y, size, alpha = 0.4) {
  ctx.save();
  ctx.globalAlpha = alpha;
  drawSuit(suit, x, y, size);
  ctx.restore();
}

function drawSuitTrim(ctx) {
  const suits = Object.keys(SUITS);
  suits.forEach((suit, index) => {
    const x = 160 + index * 240;
    drawSuitOrnament(ctx, suit, x, 746, 12, 0.75);
    drawDivider(ctx, x + 22, 746, x + 180, 746);
  });
}

function drawPageNumber(ctx, current, total, x = 1200, y = 748) {
  label(ctx, `${current} / ${total}`, x, y, 14, palette.muted, 'right', 600);
}

function drawPill(ctx, value, x, y, width, color) {
  rounded(ctx, x, y, width, 28, '#201d25', 14);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
  label(ctx, value, x + width / 2, y + 19, 12, color, 'center', 700);
}

function drawStarRating(ctx, difficulty, x, y) {
  const rating = difficulty === 'hard' ? 3 : difficulty === 'normal' ? 2 : 1;
  for (let index = 0; index < 3; index += 1) {
    const active = index < rating;
    drawSuitOrnament(ctx, 'Star', x + index * 22, y, 8, active ? 0.95 : 0.22);
  }
}

function drawDifficultyLegend(ctx, x, y) {
  const entries = [
    ['EASY', '#8fce91'],
    ['NORMAL', '#e2c275'],
    ['HARD', '#df8a84'],
  ];
  entries.forEach(([name, color], index) => {
    const rowY = y + index * 28;
    drawPill(ctx, name, x, rowY, 92, color);
    const key = name.toLowerCase();
    const setting = DIFFICULTIES[key];
    label(ctx, `${setting.lookahead} move foresight`, x + 108, rowY + 19, 13, palette.paper, 'left', 500);
  });
}

function drawModeSeal(ctx, x, y, title, suit = 'Neutral') {
  ctx.save();
  ctx.strokeStyle = SUITS[suit]?.color ?? palette.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 42, 0, Math.PI * 2);
  ctx.stroke();
  drawSuit(suit, x, y, 20);
  label(ctx, title, x, y + 62, 12, palette.gold, 'center', 700);
  ctx.restore();
}

function drawTitleMotif(ctx) {
  const corners = [
    ['Ember', 90, 118],
    ['Tide', 1190, 118],
    ['Thorn', 64, 526],
    ['Star', 1216, 526],
  ];
  corners.forEach(([suit, x, y]) => drawModeSeal(ctx, x, y, suit.toUpperCase(), suit));
}

function drawMiniCard(ctx, card, x, y, scale = 1) {
  const width = 66 * scale;
  const height = 88 * scale;
  rounded(ctx, x, y, width, height, '#24212a', 7);
  ctx.strokeStyle = RARITY[card.rarity] ?? palette.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
  drawSuit(card.suit, x + width / 2, y + height * 0.43, 13 * scale);
  label(ctx, `${card.cost}`, x + 8, y + 16, 13 * scale, '#fff', 'center', 900);
  label(ctx, card.name.slice(0, 9), x + width / 2, y + height - 8, 8 * scale, palette.paper, 'center', 600);
}

function drawSuitFilterTabs(ctx, hits, filter, setFilter) {
  const filters = ['All', ...Object.keys(SUITS)];
  const totalWidth = 1040;
  const tabWidth = totalWidth / filters.length;
  filters.forEach((suit, index) => {
    const x = 120 + index * tabWidth;
    const selected = filter === suit;
    const color = suit === 'All' ? palette.gold : SUITS[suit].color;
    rounded(ctx, x, 140, tabWidth - 8, 46, selected ? '#4a3b32' : '#292630', 10);
    ctx.strokeStyle = color;
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x + 1, 141, tabWidth - 10, 44);
    if (suit !== 'All') drawSuit(suit, x + 19, 163, 9);
    label(ctx, suit.toUpperCase(), x + (suit === 'All' ? tabWidth / 2 : tabWidth / 2 + 8), 168, 12, color, 'center', 700);
    hits.push({ x, y: 140, w: tabWidth - 8, h: 46, action: () => setFilter(suit) });
  });
}

function drawCollectionCard(ctx, hits, card, index, hovered) {
  const x = 88 + index % 10 * 110;
  const y = 194 + Math.floor(index / 10) * 84;
  const color = SUITS[card.suit]?.color ?? palette.gold;
  outlinedPanel(ctx, x, y, 98, 78, color, '#302b37');
  drawSuit(card.suit, x + 18, y + 18, 9);
  label(ctx, String(card.cost), x + 81, y + 22, 15, '#fff', 'right', 900);
  label(ctx, card.name.slice(0, 13), x + 8, y + 46, 11, color, 'left', 600);
  label(ctx, card.type === 'unit' ? `${card.attack}/${card.health}` : 'SPELL', x + 8, y + 69, 11, palette.paper);
  hits.push({ x, y, w: 98, h: 78, card, action: () => {} });
  if (hovered?.id === card.id) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, 98, 78);
    ctx.restore();
  }
}

function drawCollectionRarityCount(ctx, cards) {
  const totals = ['Common', 'Rare', 'Epic', 'Legendary']
    .map((rarity) => `${rarity.toUpperCase()} ${cards.filter((card) => card.rarity === rarity).length}`)
    .join('   ·   ');
  label(ctx, totals, 640, 682, 13, palette.muted, 'center', 500);
}

function drawKeywordMedallion(ctx, keyword, x, y, color) {
  ctx.fillStyle = '#1f1c25';
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, keyword.slice(0, 1), x, y + 6, 17, color, 'center', 800);
}

function drawKeywordDefinition(ctx, keyword, description, index) {
  const x = 110 + index % 3 * 365;
  const y = 390 + Math.floor(index / 3) * 49;
  const suit = ['Ember', 'Tide', 'Thorn', 'Star'][index % 4];
  const color = SUITS[suit].color;
  outlinedPanel(ctx, x, y, 340, 45, color, '#302b37');
  drawKeywordMedallion(ctx, keyword, x + 29, y + 29, color);
  label(ctx, keyword.toUpperCase(), x + 58, y + 23, 13, palette.gold, 'left', 800);
  label(ctx, description, x + 58, y + 38, 9, palette.paper, 'left', 500);
}

function drawChampionReference(ctx, champion, index) {
  const x = 340 + Math.floor(index / 3) * 600;
  const y = 616 + index % 3 * 18;
  drawSuit(champion.suit, x, y - 2, 8);
  label(ctx, `${champion.name} · ${champion.skill}`, x + 18, y + 3, 11, palette.paper, 'left', 500);
}

function drawRuleStep(ctx, number, heading, detail, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + 18, y + 18, 17, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, number, x + 18, y + 24, 16, '#201b20', 'center', 900);
  label(ctx, heading, x + 48, y + 15, 15, palette.gold, 'left', 800);
  label(ctx, detail, x + 48, y + 36, 11, palette.paper, 'left', 500);
}

function drawRulesSteps(ctx) {
  const steps = [
    ['DRAW', 'Draw at the start of your turn. Empty decks cause rising fatigue.'],
    ['SPEND', 'Crystals refill each round and grow to a maximum of ten.'],
    ['POSITION', 'Place units carefully: neighbors empower, guards protect.'],
    ['STRIKE', 'Attack units or the rival hero when your units are ready.'],
    ['PREVAIL', 'Reduce the opposing champion to zero life to win the court.'],
  ];
  steps.forEach(([heading, detail], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    drawRuleStep(null, `${index + 1}`, heading, detail, 110 + column * 535, 156 + row * 69, SUITS[['Ember', 'Tide', 'Thorn', 'Star', 'Neutral'][index]].color);
  });
}

function drawResultStat(ctx, labelText, value, x, y, color) {
  rounded(ctx, x - 110, y - 37, 220, 88, '#2c2832', 14);
  label(ctx, labelText, x, y - 8, 13, palette.muted, 'center', 700);
  label(ctx, value, x, y + 30, 30, color, 'center', 900);
}

function drawProgressTrack(ctx, total, progress, x, y, width) {
  rounded(ctx, x, y, width, 12, '#17151e', 6);
  const filled = total ? width * Math.min(1, progress / total) : 0;
  if (filled > 0) rounded(ctx, x, y, filled, 12, '#bc995b', 6);
}

function drawPuzzleStars(ctx, difficulty, x, y) {
  const stars = difficulty === 'hard' ? 3 : difficulty === 'normal' ? 2 : 1;
  for (let index = 0; index < 3; index += 1) {
    drawSuitOrnament(ctx, 'Star', x + index * 17, y, 6, index < stars ? 0.9 : 0.2);
  }
}

function drawSolvedStamp(ctx, solved, x, y) {
  if (!solved) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#9ad18d';
  ctx.lineWidth = 2;
  ctx.strokeRect(-35, -12, 70, 24);
  label(ctx, 'SOLVED', 0, 5, 11, '#a5e19a', 'center', 900);
  ctx.restore();
}

function drawCardPreviewBackdrop(ctx, x, y, width, height) {
  rounded(ctx, x, y, width, height, '#17151e', 18);
  ctx.strokeStyle = 'rgba(242,212,146,0.36)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
}

function drawChampionQuote(ctx, quote, x, y, width) {
  const words = String(quote ?? '').split(' ');
  let line = '';
  let row = 0;
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      label(ctx, `“${line}”`, x, y + row * 17, 11, '#c4b6a1', 'center', 500);
      line = word;
      row += 1;
    } else {
      line = next;
    }
  });
  if (line) label(ctx, `“${line}”`, x, y + row * 17, 11, '#c4b6a1', 'center', 500);
}

function drawChampionDifficultyPanel(ctx, hits, selected = 'normal', setDifficulty = () => {}) {
  outlinedPanel(ctx, 300, 668, 680, 48, '#9a7e56', '#29252e');
  label(ctx, 'AI DIFFICULTY', 400, 698, 13, palette.gold, 'center', 800);
  const choices = [
    ['easy', 'EASY', 488, 92, '#8fce91'],
    ['normal', 'NORMAL', 594, 112, '#e2c275'],
    ['hard', 'HARD', 720, 92, '#df8a84'],
  ];
  choices.forEach(([key, title, x, width, color]) => {
    drawPill(ctx, selected === key ? `✓ ${title}` : title, x, 678, width, color);
    hits.push({ x, y: 678, w: width, h: 28, action: () => setDifficulty(key) });
  });
}

function drawChampionVitals(ctx, x, y) {
  drawPill(ctx, '30 LIFE', x, y, 78, '#e78a82');
  drawPill(ctx, '2 COST SKILL', x + 84, y, 112, '#b5a1df');
}

function drawChampionDeckName(ctx, champion, x, y) {
  label(ctx, `DECK · ${champion.deck}`, x, y, 13, palette.gold, 'center', 700);
}

function drawChampionSkillName(ctx, champion, x, y) {
  label(ctx, `SKILL · ${champion.skill}`, x, y, 12, palette.paper, 'center', 600);
}

function drawChampionSuitLabel(ctx, champion, x, y) {
  const suit = SUITS[champion.suit] ?? SUITS.Neutral;
  drawSuit(champion.suit, x - 56, y - 5, 10);
  label(ctx, champion.suit.toUpperCase(), x, y, 11, suit.color, 'center', 800);
}

function drawChampionStats(ctx, champion, x, y) {
  drawChampionSkillName(ctx, champion, x, y);
  drawChampionDeckName(ctx, champion, x, y + 19);
  drawChampionVitals(ctx, x - 98, y + 36);
}

function drawGauntletStatus(ctx, index, progress, x, y) {
  const cleared = index < progress;
  const current = index === progress;
  const locked = index > progress;
  const status = cleared ? 'CLEARED' : current ? 'CURRENT RIVAL' : 'LOCKED';
  const color = cleared ? '#9ad18d' : current ? palette.gold : '#847d80';
  drawPill(ctx, status, x - 55, y, 110, color);
  if (locked) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#121118';
    ctx.fillRect(x - 116, y - 103, 232, 138);
    ctx.restore();
  }
}

function drawGauntletPath(ctx) {
  ctx.save();
  ctx.setLineDash([5, 8]);
  drawDivider(ctx, 185, 355, 1095, 355, 'rgba(242,212,146,0.24)');
  ctx.restore();
}

function drawDraftProgress(ctx, selected) {
  drawProgressTrack(ctx, 20, selected.length, 300, 707, 680);
  label(ctx, `${selected.length} OF 20 PICKS`, 640, 696, 14, palette.gold, 'center', 700);
}

function drawDraftSuitBalance(ctx, selected) {
  const totals = Object.keys(SUITS).map((suit) => ({
    suit,
    count: selected.filter((card) => card.suit === suit).length,
  }));
  totals.forEach((entry, index) => {
    const x = 365 + index * 112;
    drawSuit(entry.suit, x, 665, 8);
    label(ctx, `${entry.count}`, x + 14, 670, 11, SUITS[entry.suit].color, 'left', 700);
  });
}

function drawDraftChoiceLabel(ctx, card, index, x, y) {
  drawPill(ctx, `OPTION ${index + 1}`, x, y, 104, SUITS[card.suit].color);
  label(ctx, `${card.rarity.toUpperCase()} · ${card.type.toUpperCase()}`, x + 110, y + 19, 11, RARITY[card.rarity], 'left', 700);
}

function drawPuzzleProgress(ctx, progress) {
  const count = progress instanceof Set ? progress.size : progress;
  drawProgressTrack(ctx, 12, count, 350, 694, 580);
  label(ctx, `${count} / 12 SOLVED`, 640, 684, 14, palette.gold, 'center', 700);
}

function drawCollectionCount(ctx, cards, filter) {
  const total = CARDS.filter((card) => filter === 'All' || card.suit === filter).length;
  label(ctx, `${total} CARDS SHOWN`, 640, 194, 12, palette.muted, 'center', 600);
  drawCollectionRarityCount(ctx, cards);
}

function drawRulesFooter(ctx) {
  drawSuitTrim(ctx);
  label(ctx, 'MOUSE TO SELECT · NUMBER KEYS PLAY HAND CARDS · SPACE ENDS YOUR TURN · ESCAPE CANCELS', 640, 776, 12, palette.muted, 'center', 500);
}

function drawResultFactsExpanded(ctx, state) {
  const values = [
    ['ROUND', String(state.rounds), palette.gold],
    ['TOTAL DAMAGE', String(state.totalDamage ?? state.damage ?? 0), '#efaa74'],
    ['BIGGEST HIT', String(state.maximumDamage ?? state.maxDamage ?? 0), palette.paper],
    ['CARDS PLAYED', String(state.cardsPlayed ?? 0), palette.gold],
    ['MINIONS SUMMONED', String(state.minionsSummoned ?? 0), '#9ad18d'],
    ['KEYWORDS TRIGGERED', String(state.keywordsTriggered ?? 0), '#91cde0'],
  ];
  values.forEach(([heading, value, color], index) => {
    const row = Math.floor(index / 3);
    const column = index % 3;
    drawResultStat(ctx, heading, value, 370 + column * 270, 419 + row * 94, color);
  });
}

/** 在标题屏展示六位冠军及其技能，令游戏阵容一眼可见。 */
function drawChampionRoster(ctx) {
  CHAMPIONS.forEach((champion, index) => {
    const x = 112 + index * 211;
    const color = (SUITS[champion.suit] ?? SUITS.Neutral).color;
    rounded(ctx, x - 91, 641, 182, 82, '#292630', 12);
    drawSuit(champion.suit, x - 65, 669, 15);
    label(ctx, champion.name, x + 4, 670, 14, palette.gold, 'center', 700);
    label(ctx, champion.skill.toUpperCase(), x + 4, 697, 13, color, 'center', 700);
  });
}

function drawSubtitleRule(ctx, text, x, y, width) {
  label(ctx, text, x, y, 14, palette.muted, 'center', 500);
  drawDivider(ctx, x - width / 2, y + 10, x + width / 2, y + 10);
}

function drawScreenBackdrop(ctx, accent = '#8d704e') {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 24, 1232, 752);
  drawOrnament(ctx, 34, 34, accent);
  drawOrnament(ctx, 1246, 34, accent);
  drawOrnament(ctx, 34, 766, accent);
  drawOrnament(ctx, 1246, 766, accent);
  ctx.restore();
}

function drawOrnament(ctx, x, y, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 7, y);
  ctx.lineTo(x + 7, y);
  ctx.moveTo(x, y - 7);
  ctx.lineTo(x, y + 7);
  ctx.stroke();
}

function drawCardHoverPreview(ctx, hovered, x, y) {
  if (!hovered) return;
  drawCardPreviewBackdrop(ctx, x - 14, y - 14, 220, 320);
  drawCard(hovered, x, y, 192, 292, true);
}

function drawOpponentInformation(ctx, champion, difficulty, x, y) {
  drawSuit(champion.suit, x, y, 18);
  label(ctx, champion.name, x + 30, y + 5, 15, palette.gold, 'left', 700);
  label(ctx, `${difficulty.toUpperCase()} · ${champion.deck}`, x + 30, y + 27, 12, palette.paper, 'left', 500);
}

function drawCardCountBadge(ctx, count, x, y) {
  ctx.fillStyle = '#201d25';
  ctx.beginPath();
  ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.gold;
  ctx.stroke();
  label(ctx, count, x, y + 6, 15, palette.gold, 'center', 800);
}

function drawDraftDeckPreview(ctx, selected) {
  const visible = selected.slice(-12);
  visible.forEach((card, index) => {
    const row = Math.floor(index / 6);
    const column = index % 6;
    drawMiniCard(ctx, card, 265 + column * 86, 585 + row * 48, 0.52);
  });
  drawCardCountBadge(ctx, selected.length, 1032, 617);
}

function drawPuzzleDifficulty(ctx, puzzle, x, y) {
  const difficulty = puzzle.difficulty ?? (puzzle.enemyLife > 20 ? 'hard' : puzzle.enemyLife > 12 ? 'normal' : 'easy');
  drawStarRating(ctx, difficulty, x, y);
  label(ctx, difficulty.toUpperCase(), x + 67, y + 4, 10, palette.muted, 'left', 600);
}

function drawPuzzleCard(ctx, hits, puzzle, index, progress) {
  const x = 130 + index % 4 * 265;
  const y = 168 + Math.floor(index / 4) * 160;
  const solved = index < progress;
  const color = solved ? '#7eaa74' : SUITS[['Ember', 'Tide', 'Thorn', 'Star'][index % 4]].color;
  outlinedPanel(ctx, x, y, 225, 118, color, solved ? '#34443a' : '#302b37');
  label(ctx, `${String(index + 1).padStart(2, '0')}  ${puzzle.title}`, x + 16, y + 31, 15, palette.gold, 'left', 700);
  label(ctx, `${puzzle.enemyLife} ENEMY LIFE`, x + 16, y + 59, 12, palette.paper, 'left', 500);
  drawPuzzleDifficulty(ctx, puzzle, x + 20, y + 84);
  drawSolvedStamp(ctx, solved, x + 185, y + 96);
  hits.push({ x, y, w: 225, h: 118, action: () => {} });
}

function drawChampionCard(ctx, hits, hero, index, choose) {
  const x = 90 + index % 3 * 370;
  const y = 155 + Math.floor(index / 3) * 270;
  const color = SUITS[hero.suit].color;
  outlinedPanel(ctx, x, y, 330, 226, color);
  drawChampionPortrait(hero, x + 165, y + 55, 32);
  label(ctx, `${index + 1}. ${hero.name}`, x + 165, y + 105, 20, palette.gold, 'center', 800);
  label(ctx, hero.title, x + 165, y + 130, 14, palette.paper, 'center', 500);
  drawChampionSuitLabel(ctx, hero, x + 165, y + 151);
  drawChampionSkillName(ctx, hero, x + 165, y + 172);
  drawChampionDeckName(ctx, hero, x + 165, y + 192);
  drawChampionQuote(ctx, hero.quote, x + 165, y + 211, 280);
  hits.push({ x, y, w: 330, h: 226, action: () => choose(index) });
}

function drawCollectionPageIndicator(ctx, cards) {
  const pages = Math.max(1, Math.ceil(cards.length / 60));
  drawPageNumber(ctx, 1, pages, 1200, 724);
}

function drawCollectionEmptyState(ctx, filter) {
  if (CARDS.some((card) => filter === 'All' || card.suit === filter)) return;
  label(ctx, 'NO CARDS IN THIS SUIT', 640, 390, 22, palette.muted, 'center', 700);
}

function drawCollectionGridFrame(ctx) {
  outlinedPanel(ctx, 70, 194, 1140, 464, '#655742', 'rgba(23,21,30,0.55)');
}

function drawCollectionFilterTitle(ctx, filter) {
  const title = filter === 'All' ? 'COMPLETE ARCHIVE' : `${filter.toUpperCase()} ARCHIVE`;
  label(ctx, title, 640, 130, 14, palette.gold, 'center', 700);
}

function drawCollectionHoverCaption(ctx, hovered) {
  if (!hovered) return;
  label(ctx, hovered.name, 1110, 712, 15, palette.gold, 'center', 700);
  label(ctx, `${hovered.rarity.toUpperCase()} · ${hovered.suit.toUpperCase()}`, 1110, 734, 11, palette.paper, 'center', 500);
}

function drawRuleKeywordHeader(ctx) {
  label(ctx, 'KEYWORD FIELD GUIDE', 640, 370, 15, palette.gold, 'center', 800);
  drawDivider(ctx, 300, 378, 980, 378);
}

function drawChampionReferenceHeader(ctx) {
  label(ctx, 'SIX CHAMPIONS', 640, 606, 12, palette.gold, 'center', 800);
}

function drawFooterVersion(ctx, value) {
  label(ctx, value, 1210, 28, 10, '#766c65', 'right', 500);
}

function drawScreenDecoration(ctx, suit) {
  drawSuitOrnament(ctx, suit, 640, 785, 9, 0.65);
}

function drawProgressLabel(ctx, labelText, current, total, x, y) {
  label(ctx, `${labelText} ${current} / ${total}`, x, y, 12, palette.paper, 'center', 600);
}

function drawGauntletStepNumber(ctx, number, x, y, active, cleared) {
  const color = cleared ? '#8fca84' : active ? palette.gold : '#706b70';
  ctx.fillStyle = active ? '#59462e' : '#25222b';
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, number, x, y + 6, 14, color, 'center', 800);
}

function drawGauntletPathSteps(ctx, progress) {
  GAUNTLET.forEach((rung, index) => {
    const x = 102 + index % 4 * 280;
    const y = 175 + Math.floor(index / 4) * 208;
    const cleared = index < progress;
    const active = index === progress;
    drawGauntletStepNumber(ctx, index + 1, x + 205, y + 20, active, cleared);
    drawGauntletStatus(ctx, index, progress, x + 120, y + 125);
  });
}

function drawModeButton(ctx, hits, title, x, y, action, color) {
  rounded(ctx, x, y, 180, 52, '#302b37', 12);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, 178, 50);
  label(ctx, title, x + 90, y + 32, 16, color, 'center', 800);
  hits.push({ x, y, w: 180, h: 52, action });
}

function drawKeyboardInstructions(ctx) {
  const hints = [
    ['1–8', 'Choose a card'],
    ['SPACE', 'End your turn'],
    ['ESC', 'Cancel selection'],
    ['M', 'Toggle sound'],
  ];
  hints.forEach(([key, description], index) => {
    const x = 165 + index * 255;
    drawPill(ctx, key, x, 722, 72, palette.gold);
    label(ctx, description, x + 84, 741, 13, palette.paper, 'left', 500);
  });
}

function drawVictoryFlourish(ctx, won, time) {
  ctx.save();
  ctx.globalAlpha = 0.09 + Math.sin(time * 2) * 0.025;
  ctx.fillStyle = won ? '#efc46f' : '#7895b8';
  ctx.beginPath();
  ctx.arc(640, 335, 230 + Math.sin(time * 2) * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawResultTitle(ctx, won) {
  const title = won ? 'VICTORY' : 'DEFEAT';
  const color = won ? '#f2d492' : '#a7bed6';
  label(ctx, title, 640, 285, 92, color, 'center', 900);
}

function drawCardRarityCounts(ctx, cards) {
  const rarityTypes = Object.keys(RARITY);
  rarityTypes.forEach((rarity, index) => {
    const count = cards.filter((card) => card.rarity === rarity).length;
    const x = 240 + index * 270;
    drawSuitOrnament(ctx, 'Star', x - 84, 704, 6, 0.8);
    label(ctx, `${rarity.toUpperCase()} ${count}`, x, 709, 12, RARITY[rarity], 'center', 600);
  });
}

function drawDraftChoicePanel(ctx, card, index, x, y) {
  const color = SUITS[card.suit]?.color ?? palette.gold;
  outlinedPanel(ctx, x, y, 218, 360, color, '#28242c');
  drawDraftChoiceLabel(ctx, card, index, x + 12, y + 12);
  drawCard(card, x + 29, y + 55, 160, 235, true);
  label(ctx, card.flavor ?? '', x + 109, y + 322, 10, palette.muted, 'center', 500);
}

function drawChampionFooter(ctx, hero) {
  const quote = hero.quote ?? 'The court remembers every move.';
  drawChampionQuote(ctx, quote, 640, 720, 700);
}

function drawPuzzleGridLegend(ctx) {
  drawPill(ctx, 'SOLVED', 1015, 125, 92, '#9ad18d');
  drawPill(ctx, 'UNSOLVED', 1115, 125, 108, palette.muted);
}

function drawCollectionGridStatus(ctx, filter, cards) {
  const count = cards.length;
  label(ctx, `${filter.toUpperCase()} · ${count} CARDS`, 640, 130, 13, palette.paper, 'center', 600);
}

function drawTitleFeature(ctx, x, y, suit, heading, detail) {
  drawSuit(suit, x, y, 12);
  label(ctx, heading, x + 24, y + 4, 12, palette.gold, 'left', 800);
  label(ctx, detail, x + 24, y + 21, 10, palette.muted, 'left', 500);
}

function drawTitleFeatures(ctx) {
  drawTitleFeature(ctx, 330, 638, 'Thorn', 'FORMATION', 'Adjacent units matter');
  drawTitleFeature(ctx, 640, 638, 'Ember', 'TACTICAL', 'Twelve working keywords');
  drawTitleFeature(ctx, 950, 638, 'Star', 'ORIGINAL', 'Five living court suits');
}

function drawDifficultyDescriptions(ctx) {
  const items = Object.entries(DIFFICULTIES);
  items.forEach(([name, value], index) => {
    const x = 185 + index * 315;
    drawStarRating(ctx, name, x, 610);
    label(ctx, `${name.toUpperCase()} · ${value.lookahead} PLY`, x + 42, 615, 12, palette.paper, 'left', 600);
  });
}

function drawGauntletRewardHint(ctx, progress) {
  const completed = Math.min(progress, GAUNTLET.length);
  label(ctx, `${completed} RIVALS DEFEATED · ${GAUNTLET.length - completed} REMAIN`, 640, 610, 14, palette.gold, 'center', 700);
}

function drawDraftSelectionHistory(ctx, selected) {
  const history = selected.slice(-5);
  history.forEach((card, index) => {
    drawMiniCard(ctx, card, 985 + index * 42, 590, 0.42);
  });
}

function drawPuzzleObjective(ctx, puzzle) {
  const objective = puzzle.objective ?? 'Find lethal this turn.';
  label(ctx, objective, 640, 748, 12, palette.paper, 'center', 500);
}

function drawCollectionCardPreview(ctx, hovered) {
  if (!hovered) return;
  drawCardPreviewBackdrop(ctx, 988, 362, 232, 334);
  drawCard(hovered, 1008, 380, 192, 292, true);
}

function drawRulesSuitExamples(ctx) {
  const examples = [
    ['Ember', 'Swift and direct damage'],
    ['Tide', 'Freeze, draw, and restore'],
    ['Thorn', 'Rally and strengthen allies'],
    ['Star', 'Ward, silence, and combo'],
    ['Neutral', 'Guard and court staples'],
  ];
  examples.forEach(([suit, detail], index) => {
    const x = 145 + index * 205;
    drawSuit(suit, x, 344, 10);
    label(ctx, suit.toUpperCase(), x + 18, 348, 10, SUITS[suit].color, 'left', 800);
    label(ctx, detail, x + 18, 365, 9, palette.muted, 'left', 500);
  });
}

function drawGauntletRivalCard(ctx, rung, index) {
  const champion = CHAMPIONS[rung.champion];
  const x = 90 + index % 4 * 280;
  const y = 190 + Math.floor(index / 4) * 205;
  drawChampionPortrait(champion, x + 202, y + 71, 23);
  label(ctx, champion.title, x + 96, y + 98, 11, palette.paper, 'center', 500);
  label(ctx, `${rung.difficulty ?? 'normal'} AI`, x + 96, y + 125, 11, palette.muted, 'center', 600);
}

function drawVictoryBanner(ctx, won) {
  const subtitle = won ? 'THE COURT REMEMBERS YOUR NAME' : 'THE ASHES KEEP YOUR OATH';
  label(ctx, subtitle, 640, 332, 18, palette.paper, 'center', 500);
}

function drawCollectionSortHeader(ctx) {
  label(ctx, 'COST · SUIT · RARITY · COMBAT TEXT', 640, 730, 11, palette.muted, 'center', 500);
}

function drawDraftCardSummary(ctx, card, x, y) {
  const stats = card.type === 'unit' ? `${card.attack} ATTACK · ${card.health} HEALTH` : 'SPELL · TARGETED EFFECT';
  label(ctx, stats, x, y, 11, palette.paper, 'center', 600);
}

function drawScreenTitleAccent(ctx, suit) {
  drawSuitOrnament(ctx, suit, 640, 104, 14, 0.82);
}

function drawScreenSubtitleAccent(ctx, subtitle) {
  drawSubtitleRule(ctx, subtitle, 640, 127, 540);
}

function drawProgressDots(ctx, total, progress, x, y, gap = 22) {
  for (let index = 0; index < total; index += 1) {
    const color = index < progress ? '#9ad18d' : index === progress ? palette.gold : '#615c62';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + index * gap, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCollectionProgress(ctx, cards) {
  drawProgressDots(ctx, 6, Math.ceil(cards.length / 10), 584, 724, 22);
}

function drawCardSuitCounts(ctx, selected) {
  const counts = Object.keys(SUITS).map((suit) => selected.filter((card) => card.suit === suit).length);
  const maximum = Math.max(1, ...counts);
  counts.forEach((count, index) => {
    const x = 350 + index * 145;
    const barHeight = Math.max(4, 35 * count / maximum);
    rounded(ctx, x, 649 - barHeight, 16, barHeight, SUITS[Object.keys(SUITS)[index]].color, 5);
  });
}

function drawCardCostCurve(ctx, selected, x, y) {
  const curve = Array.from({ length: 8 }, (_, cost) => selected.filter((card) => card.cost === cost).length);
  const highest = Math.max(1, ...curve);
  curve.forEach((count, index) => {
    const height = 28 * count / highest;
    rounded(ctx, x + index * 17, y - height, 11, Math.max(3, height), '#81b9d2', 3);
  });
}

function drawDraftDeckAnalytics(ctx, selected) {
  drawCardSuitCounts(ctx, selected);
  drawCardCostCurve(ctx, selected, 836, 650);
}

function drawBattleKeywordLegend(ctx) {
  const words = ['GUARD', 'WARD', 'SWIFT'];
  words.forEach((word, index) => {
    const x = 470 + index * 105;
    drawPill(ctx, word, x, 748, 84, SUITS[['Neutral', 'Star', 'Ember'][index]].color);
  });
}

function drawOpponentDeckDescription(ctx, rung) {
  const champion = CHAMPIONS[rung.champion];
  label(ctx, champion.deck, 640, 570, 15, palette.paper, 'center', 600);
  label(ctx, `${champion.suit.toUpperCase()} · ${rung.difficulty ?? 'NORMAL'} CHALLENGE`, 640, 593, 11, palette.muted, 'center', 500);
}
/** 绘制标题、六种模式入口以及与实际数据一致的体量说明。 */
export function drawTitleScreen(ctx, hits, actions, counts) {
  background(ctx, '', '');
  drawScreenBackdrop(ctx, '#8d704e');
  drawTitleMotif(ctx);
  const showcase = selectTitleShowcase();
  label(ctx, 'ASHEN COURT', 640, 236, 88, palette.gold, 'center', 700);
  label(ctx, 'A TACTICAL CARD GAME OF FORMATION AND FATE', 640, 286, 22, palette.paper, 'center', 500);
  label(ctx, 'Every formation is a promise. Every turn tests it.', 640, 326, 19, palette.muted, 'center', 400);
  showcase.forEach((card, index) => drawCard(card, 385 + index * 102, 338, 90, 130, true));
  addButton(ctx, hits, 'QUICK DUEL', 440, 480, 400, actions.quick, true);
  const modes = [
    ['GAUNTLET', actions.gauntlet], ['DRAFT', actions.draft], ['PUZZLES', actions.puzzles],
    ['COLLECTION', actions.collection], ['HOW TO PLAY', actions.rules],
  ];
  modes.forEach(([name, action], index) => addButton(ctx, hits, name, 188 + index * 184, 535, 164, action));
  rounded(ctx, 280, 592, 720, 42, '#28242e');
  label(ctx, `${counts.cards} CARDS  ·  ${counts.champions} CHAMPIONS  ·  ${counts.keywords} KEYWORDS  ·  ${counts.modes} MODES · ${counts.rungs}-RUNG GAUNTLET · ${counts.puzzles} PUZZLES`, 640, 619, 13, palette.gold, 'center', 700);
  drawChampionRoster(ctx);
  drawScreenDecoration(ctx, 'Neutral');
  label(ctx, 'M  SOUND', 1214, 760, 14, palette.muted, 'right', 400);
}
/** 绘制六位冠军的花色肖像、技能、专属牌组与台词。 */
export function drawChampionScreen(ctx, hits, choose, mode, difficulty = 'normal', setDifficulty = () => {}, selected = 0, start = () => {}) {
  background(ctx, 'CHOOSE YOUR CHAMPION', `SELECT A LEADER FOR ${mode.toUpperCase()}`);
  drawScreenBackdrop(ctx, SUITS.Ember.color);
  CHAMPIONS.forEach((hero, index) => {
    const x = 90 + index % 3 * 370;
    const y = 155 + Math.floor(index / 3) * 260;
    rounded(ctx, x, y, 330, 246, index === selected ? '#403747' : '#302b37');
    ctx.strokeStyle = (SUITS[hero.suit] ?? SUITS.Neutral).color;
    ctx.lineWidth = index === selected ? 4 : 2;
    ctx.strokeRect(x + 2, y + 2, 326, 242);
    drawChampionPortrait(hero, x + 165, y + 54, 31);
    label(ctx, `${index + 1}. ${hero.name}`, x + 165, y + 103, 20, palette.gold, 'center');
    label(ctx, hero.title, x + 165, y + 127, 14, palette.paper, 'center', 400);
    drawChampionSuitLabel(ctx, hero, x + 165, y + 148);
    drawChampionStats(ctx, hero, x + 165, y + 168);
    drawChampionQuote(ctx, hero.quote, x + 165, y + 232, 290);
    hits.push({ id: `champion-${index}`, x, y, w: 330, h: 246, action: () => choose(index) });
  });
  drawChampionDifficultyPanel(ctx, hits, difficulty, setDifficulty);
  addButton(ctx, hits, 'BEGIN DUEL', 1030, 735, 205, () => start(selected), true);
  addButton(ctx, hits, 'BACK', 40, 735, 120, () => choose(null));
}
/** 绘制八级车轮战进度、当前敌人与未解锁阶梯。 */
export function drawGauntletScreen(ctx, hits, progress, back) {
  background(ctx, 'THE ASHEN GAUNTLET', 'WIN TO CLIMB. EACH RIVAL BRINGS A HARDER COURT.');
  drawScreenBackdrop(ctx, SUITS.Neutral.color);
  drawGauntletPath(ctx);
  GAUNTLET.forEach((rung, index) => {
    const x = 90 + index % 4 * 280;
    const y = 190 + Math.floor(index / 4) * 205;
    const cleared = index < progress;
    rounded(ctx, x, y, 240, 142, cleared ? '#3c543e' : '#302b37');
    drawSuit(CHAMPIONS[rung.champion].suit, x + 35, y + 38, 15);
    label(ctx, `RUNG ${index + 1}`, x + 120, y + 40, 16, palette.gold, 'center');
    label(ctx, rung.title ?? CHAMPIONS[rung.champion].name, x + 96, y + 76, 17, palette.paper, 'center');
    label(ctx, `${rung.difficulty ?? 'normal'}  ·  ${cleared ? 'CLEARED' : 'AWAITING'}`, x + 96, y + 111, 12, palette.muted, 'center');
    drawGauntletRivalCard(ctx, rung, index);
  });
  drawGauntletPathSteps(ctx, progress);
  drawGauntletRewardHint(ctx, progress);
  addButton(ctx, hits, progress >= GAUNTLET.length ? 'RUN COMPLETE' : 'CONTINUE', 530, 650, 220, () => back(true), true);
  addButton(ctx, hits, 'BACK', 40, 735, 120, () => back(false));
}
/** 绘制三选一轮抽、已选牌组预览与选牌进度。 */
export function drawDraftScreen(ctx, hits, choices, selected, pick, finish, back) {
  background(ctx, 'THE ROYAL DRAFT', `CHOOSE ${selected.length} / 20 CARDS`);
  drawScreenBackdrop(ctx, SUITS.Star.color);
  choices.forEach((card, index) => {
    const x = 255 + index * 260;
    drawDraftChoicePanel(ctx, card, index, x - 4, 178);
    drawDraftCardSummary(ctx, card, x + 105, 532);
    hits.push({ x, y: 185, w: 215, h: 350, action: () => pick(card) });
  });
  rounded(ctx, 180, 575, 920, 116, '#27232d');
  label(ctx, 'YOUR DECK', 204, 605, 15, palette.gold);
  selected.slice(-10).forEach((card, index) => {
    label(ctx, `${card.cost} ${card.name}`, 205 + index % 5 * 185, 636 + Math.floor(index / 5) * 25, 12, SUITS[card.suit].color);
  });
  drawDraftProgress(ctx, selected);
  drawDraftDeckPreview(ctx, selected);
  drawDraftDeckAnalytics(ctx, selected);
  drawDraftSelectionHistory(ctx, selected);
  addButton(ctx, hits, selected.length >= 20 ? 'BATTLE' : 'BACK', 1090, 735, 150, selected.length >= 20 ? finish : back, true);
}
/** 绘制十二道谜题、完成标记和难度星级。 */
export function drawPuzzleList(ctx, hits, progress, choose, back) {
  background(ctx, 'THE TWELVE TRIALS', 'FIND THE FINISHING SEQUENCE');
  drawScreenBackdrop(ctx, SUITS.Star.color);
  drawPuzzleGridLegend(ctx);
  PUZZLES.forEach((puzzle, index) => {
    const x = 130 + index % 4 * 265;
    const y = 168 + Math.floor(index / 4) * 160;
    const solved = progress instanceof Set ? progress.has(puzzle.id) : index < progress;
    rounded(ctx, x, y, 225, 118, solved ? '#3c543e' : '#302b37');
    label(ctx, `${String(index + 1).padStart(2, '0')}  ${puzzle.title}`, x + 16, y + 36, 16, palette.gold);
    label(ctx, `${puzzle.enemyLife} ENEMY LIFE`, x + 16, y + 68, 13, palette.paper);
    label(ctx, solved ? 'SOLVED' : 'UNSOLVED', x + 16, y + 97, 12, palette.muted);
    drawPuzzleDifficulty(ctx, puzzle, x + 38, y + 104);
    drawSolvedStamp(ctx, solved, x + 187, y + 94);
    hits.push({ x, y, w: 225, h: 118, action: () => choose(puzzle) });
  });
  drawPuzzleProgress(ctx, progress);
  addButton(ctx, hits, 'BACK', 40, 735, 120, back);
}
/** 绘制花色筛选、六十张卡牌网格与悬停卡面预览。 */
export function drawCollection(ctx, hits, filter, setFilter, back, hovered = null) {
  background(ctx, 'THE ASHEN ARCHIVE', 'SIXTY CARDS · FILTER BY SUIT');
  drawScreenBackdrop(ctx, SUITS.Neutral.color);
  drawSuitFilterTabs(ctx, hits, filter, setFilter);
  drawCollectionFilterTitle(ctx, filter);
  const cards = filter === 'All' ? CARDS : CARDS.filter((card) => card.suit === filter);
  drawCollectionGridFrame(ctx);
  cards.slice(0, 60).forEach((card, index) => drawCollectionCard(ctx, hits, card, index, hovered));
  drawCollectionCount(ctx, cards, filter);
  drawCollectionPageIndicator(ctx, cards);
  drawCollectionEmptyState(ctx, filter);
  drawCollectionCardPreview(ctx, hovered);
  drawCollectionHoverCaption(ctx, hovered);
  drawCardRarityCounts(ctx, cards);
  drawCollectionSortHeader(ctx);
  addButton(ctx, hits, 'BACK', 40, 735, 120, back);
}
/** 绘制回合步骤、花色说明、关键词图鉴与键鼠操作。 */
export function drawRulesScreen(ctx, hits, back) {
  background(ctx, 'HOW TO PLAY', 'WIN THE COURT THROUGH POSITION, TIMING, AND TARGET CHOICE');
  drawScreenBackdrop(ctx, SUITS.Tide.color);
  const copy = [
    'Spend crystals to play units and spells. Units usually wait one turn before attacking.',
    'Your left-to-right formation matters: Rally strengthens neighbors and Cleave hits adjacent units.',
    'Guard units protect their allies. Remove, silence, or outmaneuver them before striking the hero.',
    'At the start of each turn, gain a crystal and draw. Your hero skill costs two crystals.',
    'Reduce the opposing champion to zero life. If a deck runs dry, fatigue damage keeps increasing.',
  ];
  copy.forEach((line, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const suit = ['Ember', 'Tide', 'Thorn', 'Star', 'Neutral'][index];
    const x = 105 + column * 535;
    const y = 157 + row * 57;
    drawRuleStep(ctx, String(index + 1), `STEP ${index + 1}`, line, x, y, SUITS[suit].color);
  });
  drawRulesSuitExamples(ctx);
  drawRuleKeywordHeader(ctx);
  Object.entries(KEYWORD_RULES).forEach(([word, description], index) => drawKeywordDefinition(ctx, word, description, index));
  drawChampionReferenceHeader(ctx);
  CHAMPIONS.forEach((champion, index) => drawChampionReference(ctx, champion, index));
  drawKeyboardInstructions(ctx);
  drawRulesFooter(ctx);
  addButton(ctx, hits, 'BACK', 40, 735, 120, back);
}
/** 绘制冷暖色调区分的胜负画面与关键对局事实。 */
export function drawResultScreen(ctx, hits, won, state, retry, home, time = 0) {
  const animationTime = Number.isFinite(time) ? time : 0;
  const color = won ? '#f2d492' : '#d78b8d';
  background(ctx, 'THE FINAL TALLY', won ? 'THE COURT REMEMBERS YOUR NAME' : 'THE ASHES KEEP YOUR OATH');
  drawScreenBackdrop(ctx, won ? '#c99a52' : '#6d89a8');
  drawVictoryFlourish(ctx, won, animationTime);
  ctx.save();
  ctx.globalAlpha = 0.12 + Math.sin(animationTime * 2) * 0.04;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(640, 390, 200 + Math.sin(animationTime * 2) * 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawResultTitle(ctx, won);
  drawVictoryBanner(ctx, won);
  const playerChampion = CHAMPIONS[state.players[0].champion] ?? CHAMPIONS[0];
  const rivalChampion = CHAMPIONS[state.players[1].champion] ?? CHAMPIONS[0];
  label(ctx, `YOU · ${playerChampion.name}  VS  RIVAL · ${rivalChampion.name}`, 640, 374, 18, palette.paper, 'center', 700);
  drawResultFactsExpanded(ctx, state);
  label(ctx, `${Math.max(0, state.players[0].life)} PLAYER LIFE REMAINING`, 640, 604, 17, palette.paper, 'center', 600);
  addButton(ctx, hits, won ? 'PLAY AGAIN' : 'RETRY', 400, 635, 220, retry, true);
  addButton(ctx, hits, 'MAIN MENU', 660, 635, 220, home);
}
