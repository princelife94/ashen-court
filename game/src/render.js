import { WIDTH, HEIGHT, SUITS, RARITY } from './config.js';
import { CARDS, cardById } from './cards.js';
import { CHAMPIONS } from './champions.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
export const hitboxes = [];
const suitOrder = ['Ember', 'Tide', 'Thorn', 'Star', 'Neutral'];
const gold = '#f2d492';
const paper = '#f5ead6';
const ink = '#17151e';

function roundedRect(x, y, width, height, color, radius = 12) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function strokeRoundedRect(x, y, width, height, color, radius = 12, lineWidth = 2) {
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.stroke();
}

function drawText(value, x, y, size = 24, color = paper, align = 'left', weight = 700) {
  context.fillStyle = color;
  context.font = `${weight} ${size}px Georgia, serif`;
  context.textAlign = align;
  context.textBaseline = 'alphabetic';
  context.fillText(String(value), x, y);
}

function drawCenteredText(value, x, y, size, color, weight = 700) {
  drawText(value, x, y, size, color, 'center', weight);
}

function drawLine(x1, y1, x2, y2, color, width = 1) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function drawCircle(x, y, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

function suitColor(suit) {
  return SUITS[suit]?.color ?? gold;
}

function rarityColor(rarity) {
  return RARITY[rarity] ?? '#c8c6cc';
}

/** 绘制颜色与独特几何路径双编码的花色徽记。 */
export function drawSuit(suit, x, y, size = 25) {
  context.save();
  context.translate(x, y);
  context.fillStyle = suitColor(suit);
  context.strokeStyle = suitColor(suit);
  context.lineWidth = Math.max(2, size * 0.12);
  context.beginPath();

  if (suit === 'Star') {
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + index * Math.PI / 5;
      const radius = index % 2 === 0 ? size : size * 0.43;
      const xPoint = Math.cos(angle) * radius;
      const yPoint = Math.sin(angle) * radius;
      if (index === 0) context.moveTo(xPoint, yPoint);
      else context.lineTo(xPoint, yPoint);
    }
    context.closePath();
    context.fill();
  } else if (suit === 'Ember') {
    context.moveTo(0, size);
    context.bezierCurveTo(-size, size * 0.15, size * 0.7, -size * 0.3, 0, -size);
    context.bezierCurveTo(size * 0.15, -size * 0.15, -size * 0.75, -size * 0.2, 0, size);
    context.fill();
  } else if (suit === 'Tide') {
    context.moveTo(-size, size * 0.1);
    context.quadraticCurveTo(-size * 0.5, -size * 0.65, 0, size * 0.1);
    context.quadraticCurveTo(size * 0.5, size * 0.8, size, size * 0.1);
    context.lineTo(size, size * 0.55);
    context.quadraticCurveTo(size * 0.5, size * 1.15, 0, size * 0.55);
    context.quadraticCurveTo(-size * 0.5, -size * 0.05, -size, size * 0.55);
    context.closePath();
    context.fill();
  } else if (suit === 'Thorn') {
    context.moveTo(-size, size * 0.75);
    context.quadraticCurveTo(-size * 1.1, -size * 0.6, size, -size);
    context.quadraticCurveTo(size * 1.15, size * 0.55, -size, size * 0.75);
    context.moveTo(-size * 0.65, size * 0.45);
    context.lineTo(size * 0.65, -size * 0.55);
    context.stroke();
    context.fill();
  } else {
    context.moveTo(-size, size * 0.35);
    context.lineTo(-size * 0.72, -size * 0.42);
    context.lineTo(-size * 0.28, size * 0.05);
    context.lineTo(0, -size * 0.72);
    context.lineTo(size * 0.28, size * 0.05);
    context.lineTo(size * 0.72, -size * 0.42);
    context.lineTo(size, size * 0.35);
    context.closePath();
    context.fill();
  }

  context.restore();
}

function drawGem(x, y, radius, color, value, size = 24) {
  context.save();
  context.fillStyle = color;
  context.strokeStyle = '#fff1c9';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, y - radius);
  context.lineTo(x + radius * 0.78, y - radius * 0.42);
  context.lineTo(x + radius * 0.62, y + radius * 0.58);
  context.lineTo(x, y + radius);
  context.lineTo(x - radius * 0.62, y + radius * 0.58);
  context.lineTo(x - radius * 0.78, y - radius * 0.42);
  context.closePath();
  context.fill();
  context.stroke();
  drawCenteredText(value, x, y + size * 0.34, size, '#fff', 900);
  context.restore();
}

function wrapText(value, maximumWidth, size, weight = 600) {
  context.font = `${weight} ${size}px Georgia, serif`;
  const words = String(value ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width > maximumWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrappedText(value, x, y, width, size, color, lineHeight, maximumLines = 4) {
  const lines = wrapText(value, width, size).slice(0, maximumLines);
  lines.forEach((line, index) => drawText(line, x, y + index * lineHeight, size, color, 'left', 500));
  return lines.length;
}

function drawCardFrame(x, y, width, height, rarity) {
  roundedRect(x + 5, y + 7, width, height, '#08070b', 13);
  roundedRect(x, y, width, height, '#28232d', 13);
  strokeRoundedRect(x + 2, y + 2, width - 4, height - 4, rarityColor(rarity), 12, 3);
  const gradient = context.createLinearGradient(x, y, x + width, y + height);
  gradient.addColorStop(0, 'rgba(255,255,255,0.08)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.28)');
  roundedRect(x + 5, y + 5, width - 10, height - 10, gradient, 10);
}

function drawCardCost(card, x, y, scale) {
  drawGem(x + 23 * scale, y + 23 * scale, 19 * scale, '#4b9bc4', card.cost, 24 * scale);
}

function drawCardBanner(card, x, y, width, scale) {
  roundedRect(x + 8 * scale, y + 45 * scale, width - 16 * scale, 31 * scale, '#15131b', 5 * scale);
  drawCenteredText(card.name, x + width / 2, y + 66 * scale, 15 * scale, paper, 700);
  drawSuit(card.suit, x + width - 19 * scale, y + 21 * scale, 11 * scale);
}

function drawEmberIllustration(x, y, width, height) {
  const glow = context.createRadialGradient(x + width * 0.5, y + height * 0.65, 2, x + width * 0.5, y + height * 0.65, width * 0.55);
  glow.addColorStop(0, 'rgba(255,210,112,0.85)');
  glow.addColorStop(0.35, 'rgba(236,83,42,0.58)');
  glow.addColorStop(1, 'rgba(90,25,23,0)');
  context.fillStyle = glow;
  context.fillRect(x, y, width, height);
  context.fillStyle = '#3a1f22';
  context.beginPath();
  context.moveTo(x + width * 0.32, y + height);
  context.lineTo(x + width * 0.43, y + height * 0.48);
  context.lineTo(x + width * 0.5, y + height * 0.68);
  context.lineTo(x + width * 0.6, y + height * 0.32);
  context.lineTo(x + width * 0.7, y + height);
  context.closePath();
  context.fill();
}

function drawTideIllustration(x, y, width, height) {
  const gradient = context.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, 'rgba(70,164,203,0.18)');
  gradient.addColorStop(1, 'rgba(26,61,108,0.75)');
  context.fillStyle = gradient;
  context.fillRect(x, y, width, height);
  for (let row = 0; row < 3; row += 1) {
    context.strokeStyle = `rgba(159,225,244,${0.6 - row * 0.12})`;
    context.lineWidth = 3;
    context.beginPath();
    for (let step = 0; step <= 8; step += 1) {
      const px = x + step * width / 8;
      const py = y + height * (0.55 + row * 0.17) + Math.sin(step * 1.2 + row) * 6;
      if (step === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.stroke();
  }
}

function drawThornIllustration(x, y, width, height) {
  context.fillStyle = 'rgba(52,99,55,0.28)';
  context.fillRect(x, y, width, height);
  context.strokeStyle = '#8dc67b';
  context.lineWidth = 4;
  for (let branch = 0; branch < 4; branch += 1) {
    const startX = x + width * (0.16 + branch * 0.23);
    context.beginPath();
    context.moveTo(startX, y + height);
    context.quadraticCurveTo(startX - 18, y + height * 0.45, startX + 9, y + 3);
    context.stroke();
    drawLeaf(startX + 2, y + height * 0.48, 14, branch % 2 === 0);
  }
}

function drawLeaf(x, y, size, right) {
  context.save();
  context.translate(x, y);
  context.scale(right ? 1 : -1, 1);
  context.fillStyle = '#a7d486';
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(size, -size, size * 1.4, 0);
  context.quadraticCurveTo(size, size, 0, 0);
  context.fill();
  context.restore();
}

function drawStarIllustration(x, y, width, height) {
  context.fillStyle = 'rgba(61,44,105,0.4)';
  context.fillRect(x, y, width, height);
  for (let index = 0; index < 12; index += 1) {
    const px = x + ((index * 37) % width);
    const py = y + ((index * 19) % height);
    drawSuit('Star', px, py, 3 + index % 4);
  }
  drawSuit('Star', x + width / 2, y + height / 2, Math.min(width, height) * 0.23);
}

function drawCourtIllustration(x, y, width, height) {
  context.fillStyle = 'rgba(155,111,43,0.2)';
  context.fillRect(x, y, width, height);
  const crownX = x + width / 2;
  const crownY = y + height * 0.48;
  context.fillStyle = '#e5be64';
  context.beginPath();
  context.moveTo(crownX - width * 0.28, crownY + height * 0.2);
  context.lineTo(crownX - width * 0.22, crownY - height * 0.1);
  context.lineTo(crownX - width * 0.08, crownY + height * 0.03);
  context.lineTo(crownX, crownY - height * 0.28);
  context.lineTo(crownX + width * 0.08, crownY + height * 0.03);
  context.lineTo(crownX + width * 0.22, crownY - height * 0.1);
  context.lineTo(crownX + width * 0.28, crownY + height * 0.2);
  context.closePath();
  context.fill();
}

function drawCardIllustration(card, x, y, width, height) {
  roundedRect(x, y, width, height, '#24202a', 6);
  context.save();
  context.beginPath();
  context.roundRect(x, y, width, height, 6);
  context.clip();
  if (card.suit === 'Ember') drawEmberIllustration(x, y, width, height);
  else if (card.suit === 'Tide') drawTideIllustration(x, y, width, height);
  else if (card.suit === 'Thorn') drawThornIllustration(x, y, width, height);
  else if (card.suit === 'Star') drawStarIllustration(x, y, width, height);
  else drawCourtIllustration(x, y, width, height);
  context.restore();
  strokeRoundedRect(x, y, width, height, suitColor(card.suit), 6, 2);
}

function drawKeywordIcon(keyword, x, y, size = 12) {
  const keywordColors = {
    Guard: '#e5bd66', Venom: '#93d26e', Swift: '#ff9564', Ward: '#9edcf2',
    Cleave: '#e98979', Freeze: '#7ed8ee', Thorns: '#9bc96c', Lifesteal: '#db7793',
    Rally: '#f4cf72', Silence: '#bd9be8', Combo: '#d6b7ef', Battlecry: '#eca96a',
  };
  const color = keywordColors[keyword] ?? gold;
  drawCircle(x, y, size, '#17151e');
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x, y, size - 1, 0, Math.PI * 2);
  context.stroke();
  if (keyword === 'Guard') {
    context.beginPath();
    context.moveTo(x, y - size * 0.65);
    context.lineTo(x + size * 0.55, y - size * 0.3);
    context.lineTo(x + size * 0.4, y + size * 0.45);
    context.lineTo(x, y + size * 0.75);
    context.lineTo(x - size * 0.4, y + size * 0.45);
    context.lineTo(x - size * 0.55, y - size * 0.3);
    context.closePath();
    context.stroke();
  } else {
    drawCenteredText(keyword.slice(0, 1), x, y + size * 0.35, size * 1.1, color);
  }
}

function drawKeywordRow(keywords, x, y, width, scale = 1) {
  const visible = (keywords ?? []).slice(0, 5);
  if (!visible.length) return;
  const gap = Math.min(34 * scale, width / visible.length);
  const start = x + width / 2 - gap * (visible.length - 1) / 2;
  visible.forEach((keyword, index) => {
    const iconX = start + index * gap;
    drawKeywordIcon(keyword, iconX, y - 7 * scale, 9 * scale);
    drawCenteredText(keyword.toUpperCase(), iconX, y + 15 * scale, 7 * scale, gold, 800);
  });
}

function drawCardStats(card, x, y, width, scale) {
  if (card.type !== 'unit') return;
  drawGem(x + 21 * scale, y, 18 * scale, '#bd733d', card.attack, 21 * scale);
  drawGem(x + width - 21 * scale, y, 18 * scale, '#7189c6', card.health, 21 * scale);
}

function drawCardRules(card, x, y, width, scale) {
  const description = card.text || card.effect || card.flavor || 'A card sworn to the Ashen Court.';
  return drawWrappedText(description, x + 11 * scale, y, width - 22 * scale, 11 * scale, paper, 14 * scale, 3);
}

function drawCardFace(card, x, y, width, height) {
  const scale = width / 138;
  drawCardCost(card, x, y, scale);
  drawCardBanner(card, x, y, width, scale);
  const artY = y + 82 * scale;
  const artHeight = height * 0.39;
  drawCardIllustration(card, x + 11 * scale, artY, width - 22 * scale, artHeight);
  const ruleY = artY + artHeight + 17 * scale;
  drawCardRules(card, x, ruleY, width, scale);
  drawKeywordRow(card.keywords, x + 10 * scale, y + height - 31 * scale, width - 20 * scale, scale);
  drawCardStats(card, x, y + height - 8 * scale, width, scale);
  drawCircle(x + width - 13 * scale, y + height - 13 * scale, 6 * scale, rarityColor(card.rarity));
}

function drawCardBack(x, y, width, height) {
  roundedRect(x, y, width, height, '#663d35', 13);
  strokeRoundedRect(x + 5, y + 5, width - 10, height - 10, gold, 10, 2);
  for (let index = 0; index < 5; index += 1) {
    const inset = 17 + index * 11;
    context.strokeStyle = `rgba(242,212,146,${0.75 - index * 0.1})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(x + inset, y + inset, width - inset * 2, height - inset * 2, 8);
    context.stroke();
  }
  drawSuit('Neutral', x + width / 2, y + height / 2, Math.min(width, height) * 0.18);
}

/** 手牌和图鉴共用的大图卡面，背面可用 face=false 绘制。 */
export function drawCard(card, x, y, width = 138, height = 194, face = true) {
  drawCardFrame(x, y, width, height, card?.rarity ?? 'Common');
  if (!face || !card) {
    drawCardBack(x, y, width, height);
    return;
  }
  drawCardFaceDetailed(card, x, y, width, height);
}

function drawTableBackground(time = 0) {
  const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, '#15151f');
  gradient.addColorStop(0.5, '#29212a');
  gradient.addColorStop(1, '#11151d');
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const tableGradient = context.createRadialGradient(640, 390, 80, 640, 390, 720);
  tableGradient.addColorStop(0, '#3a3031');
  tableGradient.addColorStop(1, '#1e2029');
  roundedRect(24, 20, 1232, 760, tableGradient, 46);
  strokeRoundedRect(45, 40, 1190, 720, '#8d704b', 34, 4);
  drawTableGrain(time);
  drawCandleGlow(75, 115, time);
  drawCandleGlow(1200, 680, time + 1.4);
  drawBoardDivider();
}

function drawTableGrain(time) {
  context.save();
  context.globalAlpha = 0.14;
  for (let index = 0; index < 24; index += 1) {
    const startX = 75 + index * 49;
    const drift = Math.sin(time * 0.2 + index) * 12;
    drawLine(startX, 100 + drift, startX + 35, 710 - drift, '#b59368', 1);
  }
  context.restore();
}

function drawCandleGlow(x, y, time) {
  const pulse = 0.85 + Math.sin(time * 2.5) * 0.12;
  const glow = context.createRadialGradient(x, y, 4, x, y, 135 * pulse);
  glow.addColorStop(0, 'rgba(255,191,102,0.3)');
  glow.addColorStop(1, 'rgba(255,153,77,0)');
  context.fillStyle = glow;
  context.fillRect(x - 140, y - 140, 280, 280);
}

function drawBoardDivider() {
  context.save();
  context.setLineDash([7, 9]);
  drawLine(170, 397, 1110, 397, 'rgba(233,194,132,0.34)', 2);
  context.restore();
  drawCenteredText('THE ASHEN COURT', 640, 404, 12, 'rgba(242,212,146,0.52)', 500);
}

function drawHeroPortrait(champion, x, y, radius) {
  const color = suitColor(champion.suit);
  const gradient = context.createRadialGradient(x - radius * 0.3, y - radius * 0.4, 2, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, '#241e2a');
  drawCircle(x, y, radius, '#09080d');
  drawCircle(x, y, radius - 4, gradient);
  context.strokeStyle = gold;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(x, y, radius - 2, 0, Math.PI * 2);
  context.stroke();
  drawSuit(champion.suit, x, y, radius * 0.48);
}

function drawHeroHealth(player, x, y) {
  const healthColor = player.life <= 12 ? '#ff6861' : '#fff5df';
  drawGem(x, y, 27, '#a9423c', player.life, 33);
  drawCenteredText('LIFE', x, y + 42, 12, healthColor, 800);
}

function drawArmorBadge(armor, x, y) {
  if (!armor) return;
  drawCircle(x, y, 17, '#9aa8b7');
  strokeRoundedRect(x - 14, y - 14, 28, 28, '#e0e4e3', 5, 2);
  drawCenteredText(armor, x, y + 7, 17, '#15202c', 900);
}

function drawSkillButton(player, x, y, active) {
  const available = active && player.mana >= 2;
  const color = available ? '#9874bb' : '#46404b';
  roundedRect(x, y, 132, 46, color, 12);
  drawCenteredText('HERO SKILL', x + 66, y + 19, 13, paper, 700);
  drawCenteredText('2 CRYSTALS', x + 66, y + 36, 11, available ? gold : '#aaa0a0', 600);
  if (!available) context.globalAlpha = 0.55;
  context.globalAlpha = 1;
}

function drawHeroPanel(player, side, callbacks, state) {
  const top = side === 1;
  const x = 70;
  const y = top ? 48 : 585;
  const champion = CHAMPIONS[player.champion] ?? CHAMPIONS[0];
  const color = top ? '#30252a' : '#242c36';
  if (!top) {
    const panelX = 24;
    const panelY = 586;
    roundedRect(panelX, panelY, 204, 176, color, 18);
    strokeRoundedRect(panelX, panelY, 204, 176, suitColor(champion.suit), 18, 2);
    drawHeroPortrait(champion, panelX + 48, panelY + 43, 32);
    drawText(champion.name, panelX + 91, panelY + 38, 15, gold);
    drawText(champion.title, panelX + 91, panelY + 59, 11, '#c3b9aa', 'left', 500);
    drawCenteredText(String(Math.max(0, player.life)), panelX + 102, panelY + 126, 43, player.life <= 12 ? '#ff6861' : '#fff5df', 900);
    drawCenteredText('LIFE', panelX + 102, panelY + 153, 12, gold, 800);
    drawArmorBadge(player.armor, panelX + 177, panelY + 151);
    hitboxes.push({ x: panelX, y: panelY, w: 204, h: 176, action: () => callbacks.unit({ hero: true, side }, side) });
    return;
  }
  roundedRect(x, y, 320, 95, color, 18);
  strokeRoundedRect(x, y, 320, 95, suitColor(champion.suit), 18, 2);
  drawHeroPortrait(champion, x + 49, y + 47, 34);
  drawText(champion.name, x + 93, y + 34, 19, gold);
  drawText(champion.title, x + 93, y + 57, 13, '#c3b9aa', 'left', 500);
  drawHeroHealth(player, x + 272, y + 43);
  drawArmorBadge(player.armor, x + 236, y + 78);
  hitboxes.push({ x, y, w: 320, h: 95, action: () => callbacks.unit({ hero: true, side }, side) });
}

function unitHasKeyword(unit, keyword) {
  return (unit.keywords ?? []).includes(keyword);
}

function drawUnitFrame(unit, x, y, width, height, side, selected) {
  const guarded = unitHasKeyword(unit, 'Guard');
  const fill = guarded ? '#4b3d2a' : side === 0 ? '#303442' : '#3a2d33';
  roundedRect(x + 3, y + 5, width, height, '#09080c', 12);
  roundedRect(x, y, width, height, fill, 12);
  strokeRoundedRect(x, y, width, height, selected ? '#fff0a0' : suitColor(unit.suit), 12, selected ? 4 : 2);
  if (unit.attackReady) strokeRoundedRect(x - 3, y - 3, width + 6, height + 6, '#f2d492', 15, 2);
  if (unitHasKeyword(unit, 'Ward')) drawWardAura(x + width / 2, y + height / 2, width);
  if (unit.frozen) drawFrozenOverlay(x, y, width, height);
}

function drawWardAura(x, y, width) {
  context.save();
  context.strokeStyle = 'rgba(155,224,255,0.8)';
  context.lineWidth = 3;
  context.beginPath();
  context.ellipse(x, y, width * 0.58, 48, 0, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawFrozenOverlay(x, y, width, height) {
  context.fillStyle = 'rgba(97,202,238,0.27)';
  context.beginPath();
  context.roundRect(x, y, width, height, 12);
  context.fill();
  drawCenteredText('❄', x + width / 2, y + 25, 20, '#c3f3ff');
}

function drawUnitName(unit, x, y, width) {
  const size = unit.name.length > 13 ? 11 : unit.name.length > 10 ? 13 : 15;
  drawCenteredText(unit.name, x + width / 2, y + 23, size, paper, 700);
}

function drawUnitStats(unit, x, y, width, height) {
  const attackColor = unit.damage ? '#ff756c' : '#fff';
  drawGem(x + 24, y + height - 20, 18, '#bd733d', unit.attack, 20);
  drawGem(x + width - 24, y + height - 20, 18, '#7189c6', unit.health, 20);
  if (unit.damage) drawText(`-${unit.damage}`, x + width / 2, y + height - 11, 15, attackColor, 'center');
}

function drawUnitKeywords(unit, x, y, width) {
  const keyword = (unit.keywords ?? []).find((item) => ['Guard', 'Ward', 'Thorns', 'Cleave', 'Swift'].includes(item));
  if (!keyword) return;
  const colors = { Guard: '#b98d50', Ward: '#4b91ad', Thorns: '#57845c', Cleave: '#a95d45', Swift: '#8971b1' };
  roundedRect(x + 7, y + 35, width - 14, 24, colors[keyword], 7);
  drawCenteredText(keyword.toUpperCase(), x + width / 2, y + 52, 16, '#fff7e7', 900);
}

function drawUnit(unit, x, y, side, callbacks, selected = false) {
  const width = 116;
  const height = 124;
  drawUnitFrame(unit, x, y, width, height, side, selected);
  context.save();
  context.globalAlpha = 0.34;
  drawSuit(unit.suit, x + width / 2, y + 78, 33);
  context.restore();
  drawSuit(unit.suit, x + width - 15, y + 16, 8);
  drawUnitName(unit, x, y + 2, width);
  drawUnitKeywords(unit, x, y, width);
  drawUnitStats(unit, x, y, width, height);
  hitboxes.push({ x: x - 4, y: y - 4, w: width + 8, h: height + 8, action: () => callbacks.unit(unit, side) });
}

function boardStart(units, width = 116, gap = 13) {
  return 640 - (units.length * (width + gap) - gap) / 2;
}

function drawBoardSlots(units, y, side, callbacks, selectedUnit) {
  const width = 116;
  const gap = 13;
  const start = boardStart(units, width, gap);
  units.forEach((unit, index) => {
    const x = start + index * (width + gap);
    drawUnit(unit, x, y, side, callbacks, unit === selectedUnit);
  });
}

function drawOpponentHand(count) {
  const visibleCount = Math.min(count, 8);
  const center = 640;
  const spacing = Math.min(58, 440 / Math.max(1, visibleCount - 1));
  for (let index = 0; index < visibleCount; index += 1) {
    const offset = index - (visibleCount - 1) / 2;
    const x = center + offset * spacing;
    const y = 63;
    context.save();
    context.translate(x, y);
    drawCardBack(-22, -32, 44, 64);
    context.restore();
  }
}

function handCardPosition(index, count, selected, hovered) {
  const fanWidth = Math.min(790, Math.max(0, count - 1) * 132);
  const step = count > 1 ? fanWidth / (count - 1) : 0;
  const x = 640 - fanWidth / 2 + step * index;
  const lift = selected ? 48 : hovered ? 34 : 0;
  const curve = Math.abs(index - (count - 1) / 2) * 2.5;
  return { x: x - 60, y: 588 + curve - lift, angle: (index - (count - 1) / 2) * 0.012 };
}

function drawPlayableGlow(x, y, width, height, time) {
  const alpha = 0.2 + (Math.sin(time * 4) + 1) * 0.12;
  context.save();
  context.shadowColor = `rgba(249,202,105,${alpha})`;
  context.shadowBlur = 18;
  strokeRoundedRect(x - 3, y - 3, width + 6, height + 6, '#f2d492', 14, 2);
  context.restore();
}

function drawHandCardFace(card, x, y, width, height) {
  drawCardFrame(x, y, width, height, card.rarity);
  drawGem(x + 23, y + 22, 18, '#4b9bc4', card.cost, 34);
  drawSuit(card.suit, x + width - 17, y + 17, 9);
  const nameSize = card.name.length > 17 ? 9 : card.name.length > 13 ? 10 : 12;
  drawCenteredText(card.name, x + width / 2, y + 58, nameSize, paper, 700);
  drawCardIllustration(card, x + 8, y + 65, width - 16, 55);
  const effectY = y + 99;
  roundedRect(x + 8, effectY, width - 16, 20, 'rgba(17,15,21,0.88)', 4);
  drawWrappedText((card.text || (card.type === 'unit' ? 'Court ally.' : 'Court spell.')).toUpperCase(), x + 12, effectY + 9, width - 24, 8, paper, 9, 2);
  const keyword = card.keywords?.[0];
  const keywordColor = { Guard: '#b98d50', Ward: '#4b91ad', Thorns: '#57845c', Cleave: '#a95d45', Swift: '#8971b1' }[keyword] ?? suitColor(card.suit);
  roundedRect(x + 8, y + 121, width - 16, 23, keywordColor, 6);
  const tag = keyword ? keyword.toUpperCase() : card.type.toUpperCase();
  drawCenteredText(tag, x + width / 2, y + 138, tag.length > 9 ? 12 : 15, '#fff7e7', 900);
  if (card.type === 'unit') {
    drawGem(x + 23, y + height - 24, 18, '#bd733d', card.attack, 34);
    drawGem(x + width - 23, y + height - 24, 18, '#7189c6', card.health, 34);
  }
}

function drawPlayerHand(state, callbacks, time) {
  const player = state.players[0];
  const count = player.hand.length;
  player.hand.forEach((id, index) => {
    const card = cardById(id);
    if (!card) return;
    const selected = state.selected === index;
    const position = handCardPosition(index, count, selected, false);
    const width = 120;
    const height = 188;
    if (card.cost <= player.mana) drawPlayableGlow(position.x, position.y, width, height, time);
    context.save();
    context.translate(position.x + width / 2, position.y + height / 2);
    context.rotate(position.angle);
    drawHandCardFace(card, -width / 2, -height / 2, width, height);
    context.restore();
    hitboxes.push({ x: position.x, y: position.y, w: width, h: height, card, action: () => callbacks.card(index) });
  });
}

function drawManaCrystals(player, x, y) {
  const size = 23;
  const spacing = player.maxMana > 1
    ? Math.min(29, (WIDTH - 42 - x) / (player.maxMana - 1))
    : 29;
  for (let index = 0; index < player.maxMana; index += 1) {
    const filled = index < player.mana;
    drawGem(x + index * spacing, y, 11, filled ? '#4ea6cb' : '#34404a', '', size);
  }
  drawCenteredText(`${player.mana} / ${player.maxMana}`, x + Math.max(0, player.maxMana - 1) * spacing / 2, y + 37, 21, '#bceeff', 800);
}

function drawDeckCounts(player, opponent) {
  roundedRect(1034, 152, 132, 64, 'rgba(18,17,23,0.84)', 11);
  drawText(`YOU · HAND ${player.hand.length}`, 1048, 178, 13, gold);
  drawText(`RIVAL · HAND ${opponent.hand.length}`, 1048, 202, 12, '#c7bec0');
}

function drawTurnBanner(state) {
  const isPlayerTurn = state.active === 0;
  roundedRect(486, 366, 308, 54, 'rgba(19,17,23,0.82)', 18);
  strokeRoundedRect(486, 366, 308, 54, isPlayerTurn ? '#bf9a5d' : '#85616a', 18, 2);
  drawCenteredText(`ROUND ${state.rounds + 1}`, 640, 389, 14, gold, 600);
  drawCenteredText(isPlayerTurn ? 'YOUR TURN' : 'RIVAL TURN', 640, 410, 19, paper, 800);
}

function drawBattleLog(log) {
  roundedRect(416, 428, 448, 42, 'rgba(18,16,22,0.8)', 12);
  const latest = log.slice(-1)[0] ?? 'The court waits for your move.';
  drawCenteredText(latest, 640, 455, 15, '#e0d3bd', 500);
}

function drawActionButton(label, x, y, width, height, action, enabled = true, accent = false) {
  const fill = accent ? '#b78b4c' : enabled ? '#393440' : '#29262e';
  roundedRect(x, y, width, height, fill, 12);
  strokeRoundedRect(x, y, width, height, accent ? '#f5d89b' : '#6a5b52', 12, 1);
  drawCenteredText(label, x + width / 2, y + height / 2 + 7, 17, enabled ? (accent ? '#231c20' : paper) : '#827a78', 700);
  if (enabled) hitboxes.push({ x, y, w: width, h: height, action });
}

function drawBattleActions(state, callbacks) {
  const player = state.players[0];
  drawActionButton('CONCEDE', 1085, 495, 132, 42, callbacks.surrender, true);
  drawActionButton('HERO SKILL · 2', 1085, 545, 132, 42, callbacks.skill, player.mana >= 2);
  drawActionButton('END TURN', 1085, 595, 132, 52, callbacks.end, state.active === 0, true);
  drawActionButton(`AI SPEED · ${callbacks.speedLabel ?? '1×'}`, 1005, 710, 132, 36, callbacks.speed, true);
  drawCenteredText('ENERGY', 1080, 418, 16, '#bceeff', 900);
  drawManaCrystals(player, 970, 442);
  drawDeckCounts(player, state.players[1]);
}

function drawTargetHighlights(state) {
  if (!state.targetMode || !state.targets) return;
  state.targets.forEach((target) => {
    const x = target.x ?? 0;
    const y = target.y ?? 0;
    context.save();
    context.shadowColor = '#e8ed97';
    context.shadowBlur = 18;
    const width = target.w ?? 100;
    const height = target.h ?? 90;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, y + 22);
    context.lineTo(x, y);
    context.lineTo(x + 22, y);
    context.moveTo(x + width - 22, y);
    context.lineTo(x + width, y);
    context.lineTo(x + width, y + 22);
    context.moveTo(x, y + height - 22);
    context.lineTo(x, y + height);
    context.lineTo(x + 22, y + height);
    context.moveTo(x + width - 22, y + height);
    context.lineTo(x + width, y + height);
    context.lineTo(x + width, y + height - 22);
    context.stroke();
    context.restore();
  });
}

function drawAttackArrow(from, to, color = '#efcc7a') {
  context.save();
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 95, to.x, to.y);
  context.stroke();
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  context.translate(to.x, to.y);
  context.rotate(angle);
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(-18, -9);
  context.lineTo(-18, 9);
  context.closePath();
  context.fill();
  context.restore();
}

function drawDamagePreview(unit, x, y) {
  if (!unit?.previewDamage) return;
  drawCenteredText(`-${unit.previewDamage}`, x, y, 24, '#ff6e62', 900);
}

function drawStatusOverlays(state) {
  if (state.winner !== null) {
    context.fillStyle = 'rgba(8,7,11,0.42)';
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function drawBoard(state, callbacks) {
  drawBoardSlots(state.players[1].board, 203, 1, callbacks, state.selectedUnit);
  drawBoardSlots(state.players[0].board, 458, 0, callbacks, state.selectedUnit);
}

/** 绘制对局牌桌、英雄、随从、手牌与全部行动入口。 */
export function drawTable(state, callbacks, time = 0) {
  hitboxes.length = 0;
  drawTableBackground(time);
  drawOpponentHand(state.players[1].hand.length);
  drawHeroPanel(state.players[1], 1, callbacks, state);
  drawHeroPanel(state.players[0], 0, callbacks, state);
  drawBoard(state, callbacks);
  drawBattlefieldDecorations(state);
  drawDeckStacks(state);
  drawOpponentHandCardCount(state.players[1].hand.length);
  if (state.shot === 'table' && state.shotTarget) {
    const attacker = state.players[0].board[state.shotAttackerIndex];
    const defenderIndex = state.players[1].board.findIndex((unit) => unit.id === state.shotTarget);
    const attackerX = boardStart(state.players[0].board) + state.shotAttackerIndex * 129 + 58;
    const defenderX = boardStart(state.players[1].board) + defenderIndex * 129 + 58;
    drawAttackArrow({ x: attackerX, y: 520 }, { x: defenderX, y: 327 }, '#f0cb79');
  }
  drawTurnBanner(state);
  drawPlayerHand(state, callbacks, time);
  drawBattleActions(state, callbacks);
  drawTargetHighlights(state);
  drawBattleAccessibilityLabels();
  drawResourceAndHandCounters(state);
  drawStatusOverlays(state);
}

/** 以程序化花色肖像绘制英雄头像，可由冠军选择屏复用。 */
export function drawChampionPortrait(champion, x, y, radius = 48) {
  drawHeroPortrait(champion, x, y, radius);
  const suit = champion.suit;
  context.save();
  context.globalAlpha = 0.38;
  drawSuit(suit, x + radius * 0.5, y - radius * 0.48, radius * 0.24);
  context.restore();
}

function drawResultBackground(won, time) {
  const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, won ? '#251d20' : '#141a25');
  gradient.addColorStop(1, won ? '#15151d' : '#202632');
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const aura = context.createRadialGradient(640, 350, 20, 640, 350, 280 + Math.sin(time * 2) * 12);
  aura.addColorStop(0, won ? 'rgba(237,174,84,0.35)' : 'rgba(77,111,153,0.24)');
  aura.addColorStop(1, 'rgba(10,10,15,0)');
  context.fillStyle = aura;
  context.fillRect(300, 40, 680, 620);
}

function drawResultFacts(state, won) {
  const facts = [
    ['ROUND', state.rounds], ['CARDS PLAYED', state.cardsPlayed],
    ['MINIONS SUMMONED', state.minionsSummoned], ['SPELLS CAST', state.spellsCast],
    ['KEYWORDS TRIGGERED', state.keywordsTriggered], ['TOTAL DAMAGE', state.totalDamage],
  ];
  facts.forEach(([name, value], index) => {
    const x = 92 + (index % 3) * 365;
    const y = 404 + Math.floor(index / 3) * 76;
    roundedRect(x, y, 340, 64, 'rgba(39,35,43,0.92)', 12);
    drawText(name, x + 18, y + 24, 13, '#c7bcae', 'left', 800);
    drawText(value, x + 322, y + 48, 28, won ? gold : '#a9c9e6', 'right', 900);
  });
  const moments = [
    ['BIGGEST HIT', state.maximumDamage],
    ['YOU REMAINING', Math.max(0, state.players[0].life)],
    ['RIVAL REMAINING', Math.max(0, state.players[1].life)],
  ];
  moments.forEach(([name, value], index) => {
    const x = 175 + index * 310;
    roundedRect(x, 574, 270, 72, won ? '#493829' : '#293646', 12);
    drawCenteredText(name, x + 135, 600, 14, '#d6c9b6', 800);
    drawCenteredText(value, x + 135, 632, 27, won ? '#ffba75' : '#a9c9e6', 900);
  });
}

/** 胜负主画面；main.js 通过该函数维持原结果屏接口。 */
export function drawResult(state, retry, home = () => {}) {
  hitboxes.length = 0;
  const won = state.winner === 0;
  drawResultBackground(won, 0);
  const champion = (index) => CHAMPIONS[state.players[index].champion];
  const you = champion(0);
  const rival = champion(1);
  roundedRect(210, 45, 860, 154, 'rgba(37,33,40,0.94)', 20);
  drawChampionPortrait(you, 295, 121, 47);
  drawChampionPortrait(rival, 985, 121, 47);
  drawCenteredText(`${you.name} · YOU`, 440, 111, 20, gold, 800);
  drawCenteredText(`${Math.max(0, state.players[0].life)} LIFE`, 440, 145, 23, paper, 900);
  drawCenteredText('VS', 640, 130, 24, '#d9c7a9', 900);
  drawCenteredText(`${rival.name} · RIVAL`, 840, 111, 20, '#b9cce2', 800);
  drawCenteredText(`${Math.max(0, state.players[1].life)} LIFE`, 840, 145, 23, paper, 900);
  drawCenteredText(won ? 'VICTORY' : 'DEFEAT', 640, 286, 82, won ? gold : '#9eb5d1', 900);
  drawCenteredText(won ? 'THE COURT REMEMBERS YOUR NAME' : 'GUARD THE FORMATION; NEVER LEAVE A LANE OPEN', 640, 334, 21, '#c7bcae', 700);
  drawResultFacts(state, won);
  drawActionButton(won ? 'PLAY AGAIN' : 'RETRY', 410, 690, 210, 62, retry, true, true);
  drawActionButton('MAIN MENU', 660, 690, 210, 62, home, true);
}

function drawTitleBackdrop(time) {
  const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, '#14131b');
  gradient.addColorStop(0.55, '#30252a');
  gradient.addColorStop(1, '#141820');
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawTitle(start) {
  drawTitleBackdrop(0);
  drawCenteredText('ASHEN COURT', WIDTH / 2, 112, 78, gold, 900);
  drawCenteredText('THE COURT REMEMBERS EVERY MOVE', WIDTH / 2, 157, 22, '#d8c3a0', 700);
  drawCenteredText('Formation is fate. Every choice has a cost.', WIDTH / 2, 188, 18, '#b5a99a', 500);
  const showcase = [0, 1, 2, 3, 4];
  showcase.forEach((index) => drawCard(CARDS[index], 148 + index * 202, 208, 142, 196, true));
  drawActionButton('QUICK DUEL', 455, 424, 370, 60, () => start('Quick Duel'), true, true);
  const modes = ['GAUNTLET', 'DRAFT', 'PUZZLES', 'COLLECTION', 'HOW TO PLAY'];
  const modeNames = ['Gauntlet', 'Draft', 'Puzzles', 'Collection', 'How to Play'];
  modes.forEach((mode, index) => {
    drawActionButton(mode, 120 + index * 210, 505, 190, 48, () => start(modeNames[index]), true);
  });
  drawCenteredText('60 CARDS  ·  5 SUITS  ·  6 CHAMPIONS  ·  8 RUNG GAUNTLET  ·  12 PUZZLES', 640, 594, 17, '#e7d6b8', 700);
  CHAMPIONS.forEach((champion, index) => {
    const x = 112 + index * 211;
    drawSuit(champion.suit, x, 664, 11);
    drawText(champion.name, x + 19, 660, 12, paper, 'left', 800);
    drawText(champion.skill.toUpperCase(), x + 19, 682, 11, suitColor(champion.suit), 'left', 700);
  });
}

/** 绘制兼容现有 main.js 的主游戏画面分发接口。 */
export function drawFrame(state, screen, callbacks) {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, WIDTH, HEIGHT);
  if (screen === 'title') drawTitle(callbacks.start);
  else if (screen === 'result') drawResult(state, callbacks.retry, callbacks.home);
  else drawTable(state, callbacks, performance.now() / 1000);
  return hitboxes;
}

export function cardByName(name) {
  return CARDS.find((card) => card.name === name) ?? null;
}

export function suitNames() {
  return [...suitOrder];
}

export function measureCardText(card, width = 138) {
  return wrapText(card.text ?? card.flavor ?? '', width - 22, 11 * width / 138);
}

export function drawAttackIndicator(fromX, fromY, toX, toY) {
  drawAttackArrow({ x: fromX, y: fromY }, { x: toX, y: toY });
}

export function drawPreviewDamage(unit, x, y) {
  drawDamagePreview(unit, x, y);
}

function drawOrnamentalCorner(x, y, directionX, directionY, color) {
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, y + 24 * directionY);
  context.lineTo(x, y);
  context.lineTo(x + 24 * directionX, y);
  context.stroke();
  context.restore();
}

function drawFrameOrnaments(x, y, width, height, color) {
  drawOrnamentalCorner(x, y, 1, 1, color);
  drawOrnamentalCorner(x + width, y, -1, 1, color);
  drawOrnamentalCorner(x, y + height, 1, -1, color);
  drawOrnamentalCorner(x + width, y + height, -1, -1, color);
}

function drawCardFlavor(card, x, y, width, scale) {
  if (!card.flavor) return;
  context.save();
  context.globalAlpha = 0.78;
  drawWrappedText(card.flavor, x + 11 * scale, y, width - 22 * scale, 9 * scale, '#c6b8a6', 12 * scale, 2);
  context.restore();
}

function drawCardType(card, x, y, width, scale) {
  const title = card.type === 'spell' ? 'COURT SPELL' : 'COURT UNIT';
  drawCenteredText(title, x + width / 2, y, 9 * scale, suitColor(card.suit), 800);
}

function drawCardRarity(card, x, y, scale) {
  const color = rarityColor(card.rarity);
  drawCircle(x, y, 7 * scale, color);
  context.strokeStyle = '#fff0c9';
  context.lineWidth = Math.max(1, scale);
  context.beginPath();
  context.arc(x, y, 5 * scale, 0, Math.PI * 2);
  context.stroke();
}

function drawCardFaceDetailed(card, x, y, width, height) {
  const scale = width / 138;
  drawCardCost(card, x, y, scale);
  drawSuit(card.suit, x + width - 19 * scale, y + 21 * scale, 11 * scale);
  drawCardBanner(card, x, y, width, scale);
  const artY = y + 82 * scale;
  const artHeight = height * 0.36;
  drawCardIllustration(card, x + 11 * scale, artY, width - 22 * scale, artHeight);
  const typeY = artY + artHeight + 12 * scale;
  drawCardType(card, x, typeY, width, scale);
  const ruleY = typeY + 15 * scale;
  const ruleLines = drawCardRules(card, x, ruleY, width, scale);
  const flavorY = ruleY + Math.max(1, ruleLines) * 13 * scale + 3 * scale;
  drawCardFlavor(card, x, flavorY, width, scale);
  drawKeywordRow(card.keywords, x + 10 * scale, y + height - 30 * scale, width - 20 * scale, scale);
  drawCardStats(card, x, y + height - 7 * scale, width, scale);
  drawCardRarity(card, x + width - 13 * scale, y + height - 13 * scale, scale);
  drawFrameOrnaments(x + 6 * scale, y + 6 * scale, width - 12 * scale, height - 12 * scale, rarityColor(card.rarity));
}

function drawHeroSilhouette(champion, x, y, radius) {
  context.save();
  context.fillStyle = 'rgba(12,10,16,0.68)';
  context.beginPath();
  context.moveTo(x - radius * 0.62, y + radius * 0.72);
  context.quadraticCurveTo(x - radius * 0.52, y + radius * 0.12, x - radius * 0.22, y - radius * 0.05);
  context.quadraticCurveTo(x - radius * 0.38, y - radius * 0.72, x, y - radius * 0.52);
  context.quadraticCurveTo(x + radius * 0.4, y - radius * 0.75, x + radius * 0.25, y - radius * 0.02);
  context.quadraticCurveTo(x + radius * 0.62, y + radius * 0.15, x + radius * 0.68, y + radius * 0.72);
  context.closePath();
  context.fill();
  drawSuit(champion.suit, x, y - radius * 0.12, radius * 0.22);
  context.restore();
}

function drawChampionPortraitDetailed(champion, x, y, radius) {
  drawHeroPortrait(champion, x, y, radius);
  drawHeroSilhouette(champion, x, y, radius);
  context.strokeStyle = 'rgba(255,240,205,0.72)';
  context.lineWidth = 1;
  context.beginPath();
  context.arc(x, y, radius + 5, -Math.PI * 0.82, -Math.PI * 0.18);
  context.stroke();
}

function drawHealthChange(current, maximum, x, y) {
  const ratio = Math.max(0, Math.min(1, current / maximum));
  roundedRect(x, y, 144, 9, '#18151c', 5);
  roundedRect(x, y, 144 * ratio, 9, ratio > 0.35 ? '#bd4e49' : '#e56f5d', 5);
}

function drawManaCrystalRow(player, x, y) {
  drawText(`ENERGY ${player.mana}/${player.maxMana}`, x + 110, y - 29, 18, '#bceeff', 'center', 900);
  for (let index = 0; index < 10; index += 1) {
    const filled = index < player.mana;
    const capped = index < player.maxMana;
    const color = filled ? '#54b6de' : capped ? '#496078' : '#292c39';
    drawGem(x + index * 25, y, 9, color, '', 10);
  }
}

function drawStatusPip(color, x, y, label) {
  drawCircle(x, y, 8, color);
  drawCenteredText(label, x, y + 4, 9, '#17151e', 900);
}

function drawUnitStatusPips(unit, x, y) {
  let offset = 0;
  if (unit.frozen) {
    drawStatusPip('#8ce5ff', x + offset, y, 'F');
    offset += 20;
  }
  if (unit.damage) {
    drawStatusPip('#ee7670', x + offset, y, 'W');
    offset += 20;
  }
  if (unit.attackReady) {
    drawStatusPip('#f4d27f', x + offset, y, 'A');
  }
}

function drawBoardFormationLine(units, y, guarded = false) {
  if (units.length < 2) return;
  const first = boardStart(units) + 58;
  const last = first + (units.length - 1) * 129;
  drawLine(first, y, last, y, guarded ? 'rgba(241,200,121,0.68)' : 'rgba(208,183,136,0.22)', guarded ? 4 : 2);
  for (let index = 0; index < units.length - 1; index += 1) {
    const middle = first + index * 129 + 64;
    drawCircle(middle, y, guarded ? 5 : 3, guarded ? '#f1c879' : 'rgba(242,212,146,0.55)');
  }
}

function drawSideLabel(value, x, y, color) {
  context.save();
  context.globalAlpha = 0.75;
  drawText(value, x, y, 13, color, 'left', 800);
  context.restore();
}

function drawBoardCaptions(state) {
  const hasGuard = state.players[1].board.some((unit) => unit.keywords.includes('Guard'));
  if (hasGuard) {
    drawCenteredText('GUARD FIRST · HERO LANE CLOSED', 640, 185, 16, '#f1c879', 900);
  } else drawSideLabel('RIVAL FORMATION', 420, 190, '#d7adb0');
}

function drawTurnCounter(state) {
  const value = Math.max(1, state.rounds + 1);
  drawCircle(640, 397, 23, '#19161f');
  context.strokeStyle = '#8e704e';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(640, 397, 22, 0, Math.PI * 2);
  context.stroke();
  drawCenteredText(value, 640, 405, 20, gold, 900);
}

function drawDeckStack(count, x, y, color) {
  for (let layer = 4; layer >= 0; layer -= 1) {
    roundedRect(x + layer * 2, y - layer * 2, 46, 58, layer === 0 ? color : '#18151d', 5);
    strokeRoundedRect(x + layer * 2, y - layer * 2, 46, 58, '#b99a6c', 5, 1);
  }
  drawCenteredText(count, x + 24, y + 37, 18, paper, 900);
}

function drawDeckStacks(state) {
  drawDeckStack(state.players[0].deck.length, 1180, 680, '#543b3d');
  drawDeckStack(state.players[1].deck.length, 1180, 78, '#543b3d');
}

function drawOpponentHandCardCount(count) {
  drawCenteredText(`${count} CARDS`, 810, 160, 13, '#d7cbb7', 600);
}

function drawHandLimit(player) {
  const remaining = Math.max(0, 8 - player.hand.length);
  drawText(`${remaining} SLOTS`, 1018, 745, 12, '#aaa0a0', 'left', 500);
}

function drawLowLifeWarning(player, x, y) {
  if (player.life > 10) return;
  const alpha = 0.32 + (Math.sin(performance.now() / 180) + 1) * 0.12;
  context.save();
  context.globalAlpha = alpha;
  context.strokeStyle = '#ff6059';
  context.lineWidth = 4;
  context.beginPath();
  context.arc(x, y, 39, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawPlayerHeroDetails(player, x, y) {
  drawHealthChange(player.life, 30, x, y);
  drawLowLifeWarning(player, x, y - 1);
}

function drawLogPanel(log) {
  const recent = log.slice(-3);
  roundedRect(390, 427, 500, 60, 'rgba(22,19,25,0.72)', 10);
  recent.forEach((entry, index) => {
    const alpha = index === recent.length - 1 ? 1 : 0.45;
    context.save();
    context.globalAlpha = alpha;
    drawCenteredText(entry, 640, 447 + index * 17, 12, paper, 500);
    context.restore();
  });
}

function drawButtonHint(label, key, x, y) {
  drawCircle(x, y, 10, '#c9b27d');
  drawCenteredText(key, x, y + 4, 10, '#201b20', 900);
  drawText(label, x + 17, y + 5, 11, '#c5bcae', 'left', 500);
}

function drawKeyboardHints() {
  drawButtonHint('END TURN', '␣', 456, 725);
  drawButtonHint('PLAY CARD', '1–8', 565, 725);
  drawButtonHint('SOUND', 'M', 668, 725);
}

function drawTableVignette() {
  const gradient = context.createRadialGradient(640, 400, 220, 640, 400, 780);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.42)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawHeroSkillCooldown(player, x, y) {
  if (player.mana >= 2) return;
  const remaining = 2 - player.mana;
  drawCenteredText(`${remaining} MORE`, x, y, 10, '#d5b5d2', 700);
}

function drawBattlefieldDecorations(state) {
  const guardLine = state.players[1].board.some((unit) => unit.keywords.includes('Guard'));
  drawBoardFormationLine(state.players[1].board, 331, guardLine);
  drawBoardFormationLine(state.players[0].board, 581);
  drawBoardCaptions(state);
  drawTurnCounter(state);
}

function drawPlayerResourceDetails(player) {
  drawManaCrystalRow(player, 1013, 445);
}

function drawCombatStatus(state) {
  drawDeckStacks(state);
  drawOpponentHandCardCount(state.players[1].hand.length);
  drawBattlefieldDecorations(state);
  drawPlayerResourceDetails(state.players[0]);
  drawLogPanel(state.log);
  drawKeyboardHints();
  drawTableVignette();
}

function describeSuit(suit) {
  const descriptions = {
    Ember: 'Flame marks the swift and daring.',
    Tide: 'Tides reward patience and recovery.',
    Thorn: 'Living roots strengthen the formation.',
    Star: 'Starlight shelters allies and breaks spells.',
    Neutral: 'The crown binds every court together.',
  };
  return descriptions[suit] ?? descriptions.Neutral;
}

function drawSuitLegendEntry(suit, x, y) {
  drawSuit(suit, x, y - 5, 11);
  drawText(suit.toUpperCase(), x + 20, y, 11, suitColor(suit), 'left', 800);
  drawText(describeSuit(suit), x + 20, y + 16, 10, '#b4a99a', 'left', 500);
}

function drawSuitLegend(x, y) {
  suitOrder.forEach((suit, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    drawSuitLegendEntry(suit, x + column * 190, y + row * 38);
  });
}

function drawRarityLegend(x, y) {
  const rarities = ['Common', 'Rare', 'Epic', 'Legendary'];
  rarities.forEach((rarity, index) => {
    const pointX = x + index * 82;
    drawCardRarity({ rarity }, pointX, y, 1);
    drawText(rarity.toUpperCase(), pointX + 10, y + 4, 9, '#d7cbb7', 'left', 600);
  });
}

function drawDamageBadge(value, x, y) {
  roundedRect(x - 20, y - 18, 40, 36, '#762e32', 10);
  drawCenteredText(value, x, y + 8, 21, '#fff', 900);
}

function drawArmorDetail(value, x, y) {
  if (value <= 0) return;
  drawStatusPip('#c8d0d4', x, y, String(value));
}

function drawCombatPreview(attacker, defender, x1, y1, x2, y2) {
  if (!attacker || !defender) return;
  drawAttackArrow({ x: x1, y: y1 }, { x: x2, y: y2 }, '#f0cb79');
  drawDamageBadge(attacker.attack, x2, y2 - 28);
  drawDamagePreview(defender, x2, y2 + 12);
}

function drawCardSelectionHalo(x, y, width, height) {
  context.save();
  context.shadowColor = '#f8da91';
  context.shadowBlur = 23;
  strokeRoundedRect(x, y, width, height, '#f8da91', 12, 3);
  context.restore();
}

function drawHoverCard(card, x, y, width, height) {
  if (!card) return;
  drawCard(card, x, y, width, height, true);
  drawCardSelectionHalo(x - 2, y - 2, width + 4, height + 4);
}

function drawCardCostWarning(card, mana, x, y) {
  if (card.cost <= mana) return;
  context.save();
  context.globalAlpha = 0.8;
  drawCenteredText('NOT ENOUGH CRYSTALS', x, y, 9, '#ff9c8b', 800);
  context.restore();
}

function drawBoardEmptyHint(units, x, y) {
  if (units.length) return;
  context.save();
  context.globalAlpha = 0.45;
  context.setLineDash([8, 8]);
  strokeRoundedRect(x, y, 420, 84, '#c7b38e', 18, 2);
  context.setLineDash([]);
  drawCenteredText('EMPTY FORMATION', x + 210, y + 47, 15, '#c7b38e', 600);
  context.restore();
}

function drawFormationHints(state) {
  drawBoardEmptyHint(state.players[1].board, 430, 215);
  drawBoardEmptyHint(state.players[0].board, 430, 468);
}

function drawTargetRing(x, y, radius, time = 0) {
  context.save();
  context.strokeStyle = `rgba(255,239,145,${0.55 + Math.sin(time * 5) * 0.2})`;
  context.lineWidth = 4;
  context.beginPath();
  context.arc(x, y, radius + Math.sin(time * 4) * 3, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawLegalTargetMarker(x, y, time = 0) {
  drawTargetRing(x, y, 42, time);
  drawCenteredText('TARGET', x, y + 61, 12, '#fff1a7', 800);
}

function drawGuardBanner(unit, x, y) {
  if (!unitHasKeyword(unit, 'Guard')) return;
  roundedRect(x - 28, y - 9, 56, 18, '#8b6938', 7);
  drawCenteredText('GUARD', x, y + 4, 9, '#fff2d0', 900);
}

function drawUnitBadges(unit, x, y) {
  drawUnitStatusPips(unit, x, y);
  drawGuardBanner(unit, x + 54, y + 102);
}

function drawCardStackCount(count, x, y) {
  drawCircle(x, y, 16, '#b18d55');
  drawCenteredText(count, x, y + 6, 16, '#1c1820', 900);
}

function drawDeckCounterLabels(state) {
  drawCardStackCount(state.players[0].deck.length, 1203, 671);
  drawCardStackCount(state.players[1].deck.length, 1203, 69);
}

function drawSoftGlow(x, y, radius, color, alpha = 0.22) {
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color.replace('ALPHA', String(alpha)));
  glow.addColorStop(1, color.replace('ALPHA', '0'));
  context.fillStyle = glow;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawCardRarityStrip(card, x, y, width) {
  roundedRect(x, y, width, 4, rarityColor(card.rarity), 2);
}

function drawCardSuitStamp(card, x, y, radius) {
  drawCircle(x, y, radius, '#15131b');
  drawSuit(card.suit, x, y, radius * 0.65);
}

function drawCardPremiumDetails(card, x, y, width, height) {
  drawCardRarityStrip(card, x + 9, y + height - 5, width - 18);
  drawCardSuitStamp(card, x + width - 12, y + 13, 8);
}

function drawCardArtCaption(card, x, y, width) {
  const caption = card.type === 'spell' ? 'ARCANE DECREE' : 'COURT CHAMPION';
  drawCenteredText(caption, x + width / 2, y, 8, '#f3dfbd', 800);
}

function drawCardIllustrationLabel(card, x, y, width) {
  const label = card.suit === 'Neutral' ? 'THE CROWN' : card.suit.toUpperCase();
  drawCenteredText(label, x + width / 2, y, 8, suitColor(card.suit), 900);
}

function drawManaCostPips(cost, x, y) {
  for (let index = 0; index < cost; index += 1) {
    drawCircle(x + index * 8, y, 2, '#a9e4ff');
  }
}

function drawHeroBattleStats(player, champion, x, y) {
  drawHeroPortraitDetailed(champion, x, y, 38);
  drawHealthChange(player.life, 30, x + 30, y + 53);
  drawArmorDetail(player.armor, x + 45, y + 76);
}

function drawHandArc(count, y) {
  if (count < 2) return;
  context.save();
  context.strokeStyle = 'rgba(216,192,150,0.16)';
  context.lineWidth = 1;
  context.beginPath();
  context.ellipse(640, y + 155, 455, 90, 0, Math.PI * 1.08, Math.PI * 1.92);
  context.stroke();
  context.restore();
}

function drawCrystalLabel(player, x, y) {
  drawText('CRYSTALS', x, y, 11, '#a8cbd8', 'left', 800);
  drawManaCrystals(player, x + 10, y + 20);
}

function drawTurnStatus(state) {
  const color = state.active === 0 ? '#a9deee' : '#e8acaa';
  drawCircle(640, 370, 4, color);
  drawCircle(640, 424, 4, color);
}

function drawHeroActionPrompt(state) {
  const prompt = state.active === 0 ? 'Choose a card, target, or attack.' : 'The rival considers the board.';
  drawCenteredText(prompt, 640, 438, 12, '#c2b6a7', 500);
}

function drawBattleFieldDetails(state) {
  drawFormationHints(state);
  drawDeckCounterLabels(state);
  drawTurnStatus(state);
  drawHeroActionPrompt(state);
}

function drawHandCardCount(player) {
  drawCenteredText(`HAND ${player.hand.length} / 8`, 1120, 764, 12, gold, 700);
}

function drawResourceAndHandCounters(state) {
  drawHandCardCount(state.players[0]);
}

function drawSelectedUnitOutline(unit, x, y) {
  if (!unit?.selected) return;
  context.save();
  context.shadowColor = '#ffe78b';
  context.shadowBlur = 20;
  strokeRoundedRect(x - 5, y - 5, 118, 122, '#ffe78b', 15, 4);
  context.restore();
}

function drawCardDamagePreview(card, target, x, y) {
  if (!card || !target || !card.amount) return;
  drawCenteredText(`-${card.amount}`, x, y, 25, '#ff786a', 900);
}

function drawHeroSkillAvailability(player, x, y) {
  const available = player.mana >= 2;
  drawCenteredText(available ? 'READY' : 'LOCKED', x, y, 9, available ? '#c5e6a0' : '#aaa0a0', 700);
}

function drawBattleAccessibilityLabels() {
  context.save();
  context.globalAlpha = 0.72;
  drawText('YOUR HERO', 74, 646, 10, '#c2d5e2', 'left', 700);
  drawText('RIVAL HERO', 74, 157, 10, '#e2c4c5', 'left', 700);
  context.restore();
}

function drawBattleSceneFinish(state) {
  drawBattleFieldDetails(state);
  drawResourceAndHandCounters(state);
  drawBattleAccessibilityLabels();
}
