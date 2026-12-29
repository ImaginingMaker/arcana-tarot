export type Suit = 'major' | 'wands' | 'cups' | 'swords' | 'pentacles';
export type Arcana = 'major' | 'minor';

export interface TarotCard {
  /** Canonical semantic id, e.g. "major-08" / "cups-page". */
  id: string;
  name: string;
  nameEn: string;
  /** Printed numbering label of the deck, e.g. "VIII". */
  numberLabel: string;
  arcana: Arcana;
  suit: Suit;
  /** Major: source index 0-21. Minor: 1-10, 11 page, 12 knight, 13 queen, 14 king. */
  rank: number;
  /** Canonical key into the meaning book; null for cards without a mapped meaning (Sola Busca trumps). */
  meaningKey: string | null;
  image: string;
  sourceFile?: string;
}

export interface CardMeaning {
  keywords: string[];
  meaning: string;
  love?: string;
  career?: string;
  finance?: string;
  relationship?: string;
  advice?: string;
}

export interface MeaningEntry {
  id: string;
  name: string;
  englishName: string;
  number: string;
  group: 'major' | 'minor';
  suit: string;
  suitName?: string;
  tags: string[];
  upright: CardMeaning;
  reversed: CardMeaning;
  symbolism: string;
  learningTip: string;
}

export type MeaningBook = Record<string, MeaningEntry>;

export interface DeckSource {
  name: string;
  license: string;
}

export interface DeckDefinition {
  id: string;
  name: string;
  nameEn: string;
  epithet: string;
  era: string;
  origin: string;
  artist: string;
  accent: string;
  summary: string;
  lore: string;
  note?: string;
  source: DeckSource;
  cardCount: number;
  majorCount: number;
  minorCount: number;
  cover: string;
  back: string | null;
  cards: TarotCard[];
}
