import rawDecks from './deckCards.generated.json';
import rawMeanings from './meanings.zh.json';
import type { CardMeaning, DeckDefinition, MeaningBook, TarotCard } from '../types/tarot';

interface GeneratedDeck {
  cards: TarotCard[];
  cover: string;
  back: string | null;
}

const generated = rawDecks as unknown as Record<string, GeneratedDeck>;
export const MEANINGS = rawMeanings as unknown as MeaningBook;

type DeckMeta = Omit<DeckDefinition, 'cardCount' | 'majorCount' | 'minorCount' | 'cover' | 'back' | 'cards'>;

const DECK_META: DeckMeta[] = [
  {
    id: 'rider-waite',
    name: '莱德-韦特塔罗',
    nameEn: 'Rider–Waite–Smith',
    epithet: '现代塔罗的通用语言',
    era: '1909',
    origin: '伦敦 · Rider & Company',
    artist: 'Pamela Colman Smith · A. E. Waite',
    accent: '#d8b26a',
    summary:
      '由金色黎明成员韦特构思、帕梅拉·科尔曼·史密斯绘制的 78 张全插图塔罗，奠定了当代塔罗的图像与释义体系。',
    lore:
      '1909 年首版，是历史上第一套大小阿卡纳皆配完整画面的塔罗牌。本套牌图取自 Wikimedia Commons 的 Geldard 清洗版 1909/1910 Pam-A 扫描件，公有领域（PD-old-70）。',
    note: '中文牌义参考通行韦特体系，仅供自省与娱乐',
    source: { name: 'Wikimedia Commons · Geldard RWS scans', license: 'Public Domain · PD-old-70' },
  },
  {
    id: 'marseille',
    name: '马赛塔罗',
    nameEn: 'Tarot de Marseille',
    epithet: '延续三百年的占卜传统',
    era: '17–18 世纪',
    origin: '法国 · 马赛',
    artist: '佚名 · 马赛牌系',
    accent: '#c7a45d',
    summary:
      '法国与意大利流传最广的古典塔罗牌系，以原色、木刻线条与简洁数字花色著称，是现代塔罗共同的祖先。',
    lore:
      '马赛牌系的图像可追溯至 17 世纪的纸牌工坊，影响了此后几乎所有欧洲塔罗。本套为 Wikimedia Commons 的 78 张干净重制版，公有领域；注意 VIII 为正义、XI 为力量，牌序与韦特相反。',
    note: '牌义按对应原型参照韦特体系',
    source: { name: 'Wikimedia Commons · Tarot de Marseille', license: 'Public Domain' },
  },
  {
    id: 'vieville',
    name: '维维尔塔罗',
    nameEn: 'Tarot de Viéville',
    epithet: '1650 年巴黎的隐秘古牌',
    era: '约 1650',
    origin: '巴黎 · Jacques Viéville',
    artist: 'Jacques Viéville',
    accent: '#c39a62',
    summary:
      '法国国家图书馆珍藏的早期巴黎塔罗，保留 17 世纪马赛系的牌序与独有图像，存世稀少、古意盎然。',
    lore:
      '牌序与马赛不同：VII 为正义、VIII 为战车、IX 为力量、XI 为隐士；XVI 以火焚之树代替高塔。本套 78 张加牌背扫描自 BnF Gallica（约 1706×3041），公有领域。',
    note: '牌义按对应原型参照韦特体系',
    source: { name: 'Bibliothèque nationale de France · Gallica', license: 'Public Domain' },
  },
  {
    id: 'sola-busca',
    name: '索拉布斯卡塔罗',
    nameEn: 'Sola Busca',
    epithet: '1491 年的文艺复兴全插图塔罗',
    era: '约 1491',
    origin: '意大利',
    artist: 'Nicola di maestro Antonio 工坊（传）',
    accent: '#bd8454',
    summary:
      '现存最早完整 78 张全插图塔罗，以古典英雄与寓言人物入画，其图像直接启发了韦特牌的创作。',
    lore:
      '索拉布斯卡的大阿卡纳并非通用塔罗图像体系——每张牌都是独特的英雄或寓言人物，因此大牌不映射通用牌义；小阿卡纳依花色与点数呈现。本套 720px 扫描来自 Wikimedia Commons，公有领域。',
    note: '大阿卡纳为独特图像体系，不映射韦特牌义',
    source: { name: 'Wikimedia Commons · Sola Busca', license: 'Public Domain' },
  },
  {
    id: 'visconti-sforza',
    name: '维斯康提-斯福尔扎塔罗',
    nameEn: 'Visconti-Sforza',
    epithet: '文艺复兴宫廷的鎏金手绘',
    era: '约 1450–1470',
    origin: '米兰 · 斯福尔扎宫廷',
    artist: 'Bonifacio Bembo 工坊（传）',
    accent: '#d3ac62',
    summary:
      '现存最古老、最华美的塔罗牌之一，为米兰贵族手绘，金箔、浮雕与宫廷服饰尽显文艺复兴气度。',
    lore:
      '原牌分藏于摩根图书馆与卡拉拉学院，历史上已散佚恶魔、高塔、星币骑士与宝剑三，另圣杯国王未收入本扫描集，故共 73/78 张；缺失的牌不会出现在抽牌中。本套 720px 扫描来自 Wikimedia Commons（David Madore），公有领域。',
    note: '存世 73/78 张：缺 恶魔 · 高塔 · 星币骑士 · 宝剑三 · 圣杯国王',
    source: { name: 'Wikimedia Commons · Visconti-Sforza (D. Madore scans)', license: 'Public Domain' },
  },
];

export const DECKS: DeckDefinition[] = DECK_META.map((meta) => {
  const assets = generated[meta.id];
  if (!assets) throw new Error(`Missing generated deck assets for ${meta.id}`);
  const majorCount = assets.cards.filter((c) => c.arcana === 'major').length;
  return {
    ...meta,
    cardCount: assets.cards.length,
    majorCount,
    minorCount: assets.cards.length - majorCount,
    cover: assets.cover,
    back: assets.back,
    cards: assets.cards,
  };
});

const DECK_INDEX = new Map(DECKS.map((deck) => [deck.id, deck]));

export const DEFAULT_DECK_ID = DECKS[0].id;

export function getDeck(id: string): DeckDefinition {
  const deck = DECK_INDEX.get(id);
  if (!deck) throw new Error(`Unknown deck: ${id}`);
  return deck;
}

export interface CardReadingMeaning {
  entry: MeaningEntryLike;
  side: CardMeaning;
}

type MeaningEntryLike = MeaningBook[string];

export function getCardMeaning(meaningKey: string | null, reversed: boolean): CardReadingMeaning | null {
  if (!meaningKey) return null;
  const entry = MEANINGS[meaningKey];
  if (!entry) return null;
  return { entry, side: reversed ? entry.reversed : entry.upright };
}
