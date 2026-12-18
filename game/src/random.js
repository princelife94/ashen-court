/** 可复现的伪随机数生成器，供洗牌、轮抽与 AI 使用。 */
export class Random {
  constructor(seed = 1) {
    this.state = normalizeSeed(seed);
  }

  /** 返回 [0, 1) 的确定性随机数。 */
  next() {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  /** 返回闭区间内的整数。 */
  int(minimum, maximum) {
    return Math.floor(this.next() * (maximum - minimum + 1)) + minimum;
  }

  /** 返回 [minimum, maximum) 区间内的数值。 */
  range(minimum, maximum) {
    return minimum + this.next() * (maximum - minimum);
  }

  /** 从非空数组中选取一项。 */
  pick(items) {
    if (!items.length) return undefined;
    return items[this.int(0, items.length - 1)];
  }

  /** 使用 Fisher–Yates 洗牌并返回新数组。 */
  shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swap = this.int(0, index);
      [result[index], result[swap]] = [result[swap], result[index]];
    }
    return result;
  }

  /** 按给定概率返回真值。 */
  chance(probability) {
    return this.next() < Math.max(0, Math.min(1, probability));
  }
}

/** 将数字或字符串种子稳定地映射到 32 位整数。 */
export function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed | 0;
  const text = String(seed);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash | 0;
}

/** 快捷函数：使用字符串种子构造独立随机源。 */
export function seededRandom(seed) {
  return new Random(normalizeSeed(seed));
}
