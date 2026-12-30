import type { ReadingNote } from '../data/readingNotes';
import { getReadingNote } from '../data/readingNotes';
import { SPREADS, type SpreadDefinition, type SpreadId, type SpreadSlot } from '../data/spreads';
import type { DrawnCard } from '../types/reading';
import type { DeckDefinition, Suit, TarotCard } from '../types/tarot';

export interface ReadingSummary {
  paragraphs: string[];
  tags: string[];
}

interface SummaryItem {
  card: TarotCard;
  reversed: boolean;
  slot: SpreadSlot;
  note: ReadingNote | null;
}

const SUIT_NAMES: Record<Exclude<Suit, 'major'>, string> = {
  wands: '权杖',
  cups: '圣杯',
  swords: '宝剑',
  pentacles: '星币',
};

const ELEMENT_NAMES: Record<Exclude<Suit, 'major'>, string> = {
  wands: '火',
  cups: '水',
  swords: '风',
  pentacles: '土',
};

const SUIT_FOCUS: Record<Exclude<Suit, 'major'>, string> = {
  wands: '行动与热情',
  cups: '感受与关系',
  swords: '判断与沟通',
  pentacles: '现实安排',
};

const DOMINANT_LINES: Record<Exclude<Suit, 'major'>, string> = {
  wands: '权杖偏多，行动和热情是主线。先对齐方向，免得只顾着往前冲。',
  cups: '圣杯偏多，感受和关系是主线。情绪看清之后，再决定下一步怎么做。',
  swords: '宝剑偏多，思考和沟通是主线。脑子转得快，也要分清事实和推测。',
  pentacles: '星币偏多，焦点很实在：钱、时间、身体和能落地的安排。',
};

const MISSING_LINES: Record<Exclude<Suit, 'major'>, string> = {
  wands: '没有权杖，推动事情的劲头偏弱，先找一个真正想做的理由。',
  cups: '没有圣杯，感受容易被放到一边，也要问问自己在意什么。',
  swords: '没有宝剑，判断还不够清楚，先把已知事实写下来。',
  pentacles: '没有星币，想法还需要补上一个落地的步骤。',
};

const PAIR_LINES: { ids: [string, string]; line: string }[] = [
  {
    ids: ['major-15', 'major-16'],
    line: '恶魔和高塔同现，旧的执念或结构正被松开。先别急着修补表面，看清什么本来就不该继续。',
  },
  {
    ids: ['major-16', 'major-17'],
    line: '高塔和星星同现，崩塌之后已经出现重建的线索。先收拾残局，再慢慢恢复。',
  },
  {
    ids: ['major-13', 'major-17'],
    line: '死神和星星同现，结束之后是缓慢的修复。给伤口一点恢复的时间。',
  },
  {
    ids: ['major-18', 'major-19'],
    line: '月亮和太阳同现，模糊的猜测会被照亮。把还没核实的事拿出来问清楚。',
  },
  {
    ids: ['major-15', 'major-08'],
    line: '恶魔和力量同现，关键在于管住自己的欲望或恐惧。不是硬压，而是稳稳地握住。',
  },
  {
    ids: ['major-01', 'major-02'],
    line: '魔术师和女祭司同现，行动与直觉需要校对。先想清楚，再出手。',
  },
  {
    ids: ['major-13', 'major-20'],
    line: '死神和审判同现，一个旧阶段走完了，正需要认真回望并重新选择。',
  },
  {
    ids: ['major-20', 'major-21'],
    line: '审判和世界同现，这段整理正在走向完整的收尾。',
  },
  {
    ids: ['major-16', 'swords-10'],
    line: '高塔和宝剑十同现，旧结构已经走到尽头。与其继续补漏，不如收拾残局重新开始。',
  },
  {
    ids: ['major-13', 'major-15'],
    line: '死神和恶魔同现，该结束的不只是一段关系，也可能是依赖它的方式。',
  },
];

function buildItems(drawn: DrawnCard[], deck: DeckDefinition, spread: SpreadDefinition): SummaryItem[] {
  return drawn.flatMap((entry, index) => {
    const card = deck.cards.find((candidate) => candidate.id === entry.cardId);
    if (!card) return [];
    return [
      {
        card,
        reversed: entry.reversed,
        slot: spread.slots[index] ?? { label: `第 ${index + 1} 张`, hint: '', position: [0, 0, 0] },
        note: getReadingNote(card.meaningKey, entry.reversed),
      },
    ];
  });
}

function cardLabel(item: SummaryItem): string {
  return `${item.reversed ? '逆位' : '正位'}的「${item.card.name}」`;
}

function openingLine(items: SummaryItem[], spreadId: SpreadId): string {
  if (items.length === 0) return '';
  if (spreadId === 'single' || items.length === 1) {
    return `抽到的是${cardLabel(items[0])}，落在「${items[0].slot.label}」。`;
  }
  if (spreadId === 'three' && items.length >= 3) {
    return `过去是${cardLabel(items[0])}，现在是${cardLabel(items[1])}，接下来走向${cardLabel(items[2])}。`;
  }
  if (spreadId === 'celtic' && items.length >= 3) {
    const core = items[0];
    const cross = items[1];
    const outcome = items[items.length - 1];
    return `核心是${cardLabel(core)}，横在它上面的是${cardLabel(cross)}；牌阵最后落在${cardLabel(outcome)}。`;
  }
  return `牌阵从${cardLabel(items[0])}开始，落在${cardLabel(items[items.length - 1])}。`;
}

function suitStructure(items: SummaryItem[], spreadId: SpreadId): string[] {
  const mapped = items.filter((item) => item.note !== null);
  if (!mapped.length) return [];
  const lines: string[] = [];
  const minor = mapped.filter((item) => item.card.suit !== 'major');
  const majorCount = mapped.length - minor.length;
  const unmapped = items.length - mapped.length;
  const reversedCount = mapped.filter((item) => item.reversed).length;

  if (mapped.length === 1) {
    if (majorCount === 1) {
      lines.push('大阿卡纳指向较长的阶段课题，不只看眼前一件小事。');
    } else if (minor[0].card.suit !== 'major') {
      const suit = minor[0].card.suit;
      lines.push(`${SUIT_NAMES[suit]}属${ELEMENT_NAMES[suit]}，把注意力放在${SUIT_FOCUS[suit]}上。`);
    }
  } else {
    if (majorCount === 0 && unmapped === 0) {
      lines.push('全是小阿卡纳，问题落在具体日常，不必把它想成命运转折。');
    } else if (majorCount >= 2 && majorCount >= Math.ceil(mapped.length * 0.5)) {
      lines.push(`有 ${majorCount} 张大阿卡纳，牵涉的是较长阶段的选择，不只是眼前得失。`);
    } else {
      lines.push(`大阿卡纳有 ${majorCount} 张，既关乎具体安排，也牵动更大的阶段。`);
    }
  }

  if (mapped.length > 1) {
    if (reversedCount === 0) {
      lines.push('全部正位，能量比较顺，重点是把已经看清的事做出来。');
    } else if (reversedCount === mapped.length) {
      lines.push(`${mapped.length} 张全为逆位，能量多半压在里面。先看哪些条件还没准备好，不必硬推。`);
    } else if (reversedCount >= Math.ceil(mapped.length * 0.6)) {
      lines.push(`逆位有 ${reversedCount} 张，局面更像内部调整期：不是没有路，而是有些力气还没顺过来。`);
    } else {
      lines.push('正逆位交错，事情一边推进一边修正。先守住顺的部分，再单独看卡住的那张。');
    }
  }

  if (minor.length > 0) {
    const counts = new Map<Exclude<Suit, 'major'>, number>();
    for (const item of minor) {
      if (item.card.suit === 'major') continue;
      counts.set(item.card.suit, (counts.get(item.card.suit) ?? 0) + 1);
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const [dominantSuit, dominantCount] = sorted[0] ?? ['wands', 0];
    if (minor.length > 1 && dominantCount >= Math.max(2, Math.ceil(minor.length * 0.5))) {
      lines.push(DOMINANT_LINES[dominantSuit]);
    } else if (minor.length >= 3 && counts.size === 4) {
      lines.push('四种花色都在场，生活层面牵涉得比较全，需要同时照顾感受、判断、行动和现实。');
    } else if (minor.length >= 3) {
      lines.push('几种花色都有，没有单一能量主导。把最卡的那一处单独拿出来处理。');
    }
    if (spreadId !== 'single' && minor.length >= 2 && !counts.has('pentacles') && counts.size < 4) {
      lines.push(MISSING_LINES.pentacles);
    } else if (spreadId !== 'single' && minor.length >= 2 && !counts.has('cups') && counts.size < 4) {
      lines.push(MISSING_LINES.cups);
    }
  }

  const present = new Set(mapped.map((item) => item.card.id));
  const pair = PAIR_LINES.find((entry) => present.has(entry.ids[0]) && present.has(entry.ids[1]));
  if (pair) lines.push(pair.line);

  return lines;
}

function actionLine(items: SummaryItem[], spreadId: SpreadId): string | null {
  const mapped = items.filter((item) => item.note?.advice);
  if (!mapped.length) return null;
  const focus =
    spreadId === 'three' ? (mapped.find((item) => item.slot.label.includes('现在')) ?? mapped[0]) : mapped[0];
  const advice = focus.note?.advice;
  if (!advice) return null;
  return `如果只做一件小事，可以按「${focus.card.name}」的提示来：${advice}`;
}

export function buildReadingSummary(spreadId: SpreadId, drawn: DrawnCard[], deck: DeckDefinition): ReadingSummary {
  const spread = SPREADS[spreadId];
  const items = buildItems(drawn, deck, spread);
  if (!items.length) return { paragraphs: [], tags: [] };

  const mapped = items.filter((item) => item.note);
  const unmapped = items.length - mapped.length;
  const tags: string[] = [];
  if (mapped.length) {
    const majorCount = mapped.filter((item) => item.card.arcana === 'major').length;
    const reversedCount = mapped.filter((item) => item.reversed).length;
    if (majorCount) tags.push(`${majorCount} 张大牌`);
    else if (!unmapped) tags.push('全为小牌');
    if (reversedCount) tags.push(`${reversedCount} 张逆位`);
    if (unmapped) tags.push(`${unmapped} 张画面牌`);
  } else {
    tags.push('图像观看');
  }

  const paragraphs: string[] = [];
  if (!mapped.length) {
    paragraphs.push(
      '这次抽到的画面属于索拉布斯卡独有的图像体系，不套用通用牌义。先看人物的姿态、手里的东西和场景的明暗，再对照牌位记下第一感受。',
    );
    return { paragraphs, tags };
  }

  const opening = openingLine(items, spreadId);
  const openingExtras: string[] = [];
  if (unmapped && spreadId !== 'single') {
    openingExtras.push(`另有 ${unmapped} 张属于索拉布斯卡独有的英雄图像，下面不套用韦特牌义，只留作画面观看。`);
  }
  paragraphs.push(opening + openingExtras.join(''));

  const structure = suitStructure(items, spreadId);
  if (structure.length) paragraphs.push(structure.join(''));

  const action = actionLine(items, spreadId);
  if (action) paragraphs.push(action);

  return { paragraphs, tags };
}
