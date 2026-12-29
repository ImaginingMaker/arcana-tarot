import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DECKS, DEFAULT_DECK_ID, MEANINGS, getCardMeaning, getDeck } from './decks';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const EXPECTED_COUNTS: Record<string, number> = {
  'rider-waite': 78,
  marseille: 78,
  vieville: 78,
  'sola-busca': 78,
  'visconti-sforza': 73,
};
const EXPECTED_MAJORS: Record<string, number> = {
  'rider-waite': 22,
  marseille: 22,
  vieville: 22,
  'sola-busca': 22,
  'visconti-sforza': 20,
};

describe('deck metadata', () => {
  it('registers five authoritative decks in historical display order', () => {
    expect(DECKS.map((deck) => deck.id)).toEqual([
      'rider-waite',
      'marseille',
      'vieville',
      'sola-busca',
      'visconti-sforza',
    ]);
    expect(DEFAULT_DECK_ID).toBe('rider-waite');
  });

  it('exposes complete historical and licensing metadata', () => {
    for (const deck of DECKS) {
      expect(deck.name.length).toBeGreaterThan(0);
      expect(deck.nameEn.length).toBeGreaterThan(0);
      expect(deck.epithet.length).toBeGreaterThan(0);
      expect(deck.era.length).toBeGreaterThan(0);
      expect(deck.origin.length).toBeGreaterThan(0);
      expect(deck.artist.length).toBeGreaterThan(0);
      expect(deck.summary.length).toBeGreaterThan(10);
      expect(deck.lore.length).toBeGreaterThan(10);
      expect(deck.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(deck.source.name).toMatch(/Commons|Gallica/);
      expect(deck.source.license).toMatch(/Public Domain/);
    }
  });

  it('keeps card counts consistent with the curated public-domain sources', () => {
    for (const deck of DECKS) {
      expect(deck.cardCount).toBe(EXPECTED_COUNTS[deck.id]);
      expect(deck.cards).toHaveLength(deck.cardCount);
      expect(deck.majorCount).toBe(EXPECTED_MAJORS[deck.id]);
      expect(deck.minorCount).toBe(deck.cardCount - EXPECTED_MAJORS[deck.id]);
      expect(deck.majorCount + deck.minorCount).toBe(deck.cardCount);
    }
  });
});

describe('card definitions and assets', () => {
  it('has unique, well-formed card records in every deck', () => {
    for (const deck of DECKS) {
      const ids = new Set<string>();
      for (const card of deck.cards) {
        expect(ids.has(card.id)).toBe(false);
        ids.add(card.id);
        expect(card.id).toMatch(/^(major-\d{2}|(wands|cups|swords|pentacles)-(\d{2}|page|knight|queen|king))$/);
        expect(card.name.length).toBeGreaterThan(0);
        expect(card.nameEn.length).toBeGreaterThan(0);
        expect(card.numberLabel.length).toBeGreaterThan(0);
        expect(['major', 'minor']).toContain(card.arcana);
        expect(['major', 'wands', 'cups', 'swords', 'pentacles']).toContain(card.suit);
        expect(Number.isInteger(card.rank)).toBe(true);
        expect(card.image).toBe(`/decks/${deck.id}/cards/${card.id}.webp`);
        if (card.arcana === 'major') {
          expect(card.suit).toBe('major');
          expect(card.rank).toBeGreaterThanOrEqual(0);
          expect(card.rank).toBeLessThanOrEqual(21);
        } else {
          expect(card.suit).not.toBe('major');
          expect(card.rank).toBeGreaterThanOrEqual(1);
          expect(card.rank).toBeLessThanOrEqual(14);
        }
      }
      expect(ids.size).toBe(deck.cardCount);
    }
  });

  it('resolves every card image, cover and back on disk', () => {
    for (const deck of DECKS) {
      const coverPath = path.join(PUBLIC_DIR, deck.cover.replace(/^\//, ''));
      expect(fs.existsSync(coverPath), `missing cover ${coverPath}`).toBe(true);
      expect(fs.statSync(coverPath).size).toBeGreaterThan(1000);
      expect(deck.back).toBeTruthy();
      const backPath = path.join(PUBLIC_DIR, (deck.back as string).replace(/^\//, ''));
      expect(fs.existsSync(backPath), `missing back ${backPath}`).toBe(true);
      expect(fs.statSync(backPath).size).toBeGreaterThan(1000);
      for (const card of deck.cards) {
        const cardPath = path.join(PUBLIC_DIR, card.image.replace(/^\//, ''));
        expect(fs.existsSync(cardPath), `missing card ${cardPath}`).toBe(true);
        expect(fs.statSync(cardPath).size).toBeGreaterThan(500);
      }
    }
  });

  it('maps every card to a valid meaning key, except Sola Busca trumps', () => {
    for (const deck of DECKS) {
      for (const card of deck.cards) {
        if (card.meaningKey === null) {
          expect(deck.id).toBe('sola-busca');
          expect(card.arcana).toBe('major');
        } else {
          expect(MEANINGS[card.meaningKey], `missing meaning ${card.meaningKey}`).toBeTruthy();
        }
      }
    }
    const sola = getDeck('sola-busca');
    expect(sola.cards.filter((card) => card.arcana === 'major').every((card) => card.meaningKey === null)).toBe(true);
    expect(sola.cards.filter((card) => card.arcana === 'minor').every((card) => card.meaningKey !== null)).toBe(true);
  });

  it('applies historical numbering and archetype mappings to old decks', () => {
    const rws = getDeck('rider-waite');
    expect(rws.cards.find((c) => c.id === 'major-08')).toMatchObject({
      name: '力量',
      nameEn: 'Strength',
      numberLabel: 'VIII',
    });
    expect(rws.cards.find((c) => c.id === 'major-11')).toMatchObject({
      name: '正义',
      nameEn: 'Justice',
      numberLabel: 'XI',
    });

    const marseille = getDeck('marseille');
    expect(marseille.cards.find((c) => c.id === 'major-11')).toMatchObject({
      name: '正义',
      nameEn: 'La Justice',
      numberLabel: 'VIII',
    });
    expect(marseille.cards.find((c) => c.id === 'major-08')).toMatchObject({
      name: '力量',
      nameEn: 'La Force',
      numberLabel: 'XI',
    });

    const vieville = getDeck('vieville');
    expect(vieville.cards.find((c) => c.id === 'major-11')).toMatchObject({
      name: '正义',
      nameEn: 'La Justice',
      numberLabel: 'VII',
    });
    expect(vieville.cards.find((c) => c.id === 'major-07')).toMatchObject({ numberLabel: 'VIII' });
    expect(vieville.cards.find((c) => c.id === 'major-08')).toMatchObject({ numberLabel: 'IX' });
    expect(vieville.cards.find((c) => c.id === 'major-09')).toMatchObject({ numberLabel: 'XI' });
  });

  it('records the known missing cards of Visconti-Sforza', () => {
    const visconti = getDeck('visconti-sforza');
    const ids = new Set(visconti.cards.map((card) => card.id));
    for (const missing of ['major-15', 'major-16', 'pentacles-knight', 'swords-03', 'cups-king']) {
      expect(ids.has(missing)).toBe(false);
    }
    expect(ids.has('major-17')).toBe(true);
    expect(ids.has('cups-queen')).toBe(true);
    expect(ids.has('swords-03')).toBe(false);
    expect(ids.has('pentacles-knight')).toBe(false);
    expect(visconti.note).toMatch(/73\/78/);
  });

  it('maps Sola Busca minors in suit blocks', () => {
    const sola = getDeck('sola-busca');
    const byId = new Map(sola.cards.map((card) => [card.id, card]));
    expect(byId.get('cups-01')?.sourceFile).toBe('22.jpg');
    expect(byId.get('cups-page')?.sourceFile).toBe('32.jpg');
    expect(byId.get('pentacles-01')?.sourceFile).toBe('36.jpg');
    expect(byId.get('swords-01')?.sourceFile).toBe('50.jpg');
    expect(byId.get('wands-king')?.sourceFile).toBe('77.jpg');
    expect(byId.get('major-00')).toMatchObject({ name: '大阿卡纳 00', meaningKey: null });
  });

  it('throws for unknown deck ids', () => {
    expect(() => getDeck('does-not-exist')).toThrow(/Unknown deck/);
  });
});

describe('meaning book', () => {
  it('contains 78 complete entries with upright and reversed readings', () => {
    const entries = Object.values(MEANINGS);
    expect(entries).toHaveLength(78);
    for (const entry of entries) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.englishName.length).toBeGreaterThan(0);
      for (const side of [entry.upright, entry.reversed]) {
        expect(side.keywords.length).toBeGreaterThan(0);
        expect(side.meaning.length).toBeGreaterThan(10);
        expect(side.advice && side.advice.length > 0).toBe(true);
      }
      expect(entry.symbolism.length).toBeGreaterThan(0);
      expect(entry.learningTip.length).toBeGreaterThan(0);
    }
  });

  it('returns the matching orientation and handles unmapped cards', () => {
    const upright = getCardMeaning('major-00', false);
    const reversed = getCardMeaning('major-00', true);
    expect(upright?.side).toBe(MEANINGS['major-00'].upright);
    expect(reversed?.side).toBe(MEANINGS['major-00'].reversed);
    expect(getCardMeaning(null, false)).toBeNull();
    expect(getCardMeaning('not-a-card', false)).toBeNull();
  });
});
