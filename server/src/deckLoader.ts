import fs from 'node:fs';
import path from 'node:path';
import { Card, DeckInfo } from '@dixit-2027/shared';

interface RawManifest {
  id: string;
  name: string;
  description?: string;
  author?: string;
  cover?: string;
  cards: Array<{ id: string; file: string }>;
}

export interface LoadedDeck {
  info: DeckInfo;
  cards: Card[];
}

export class DeckLibrary {
  private decksDir: string;
  private decks: Map<string, LoadedDeck> = new Map();

  constructor(decksDir: string) {
    this.decksDir = decksDir;
    this.reload();
  }

  reload(): void {
    this.decks.clear();
    if (!fs.existsSync(this.decksDir)) {
      return;
    }

    const entries = fs.readdirSync(this.decksDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const manifestPath = path.join(this.decksDir, entry.name, 'manifest.json');
      if (!fs.existsSync(manifestPath)) continue;

      try {
        const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as RawManifest;
        const deckId = raw.id || entry.name;
        const cards: Card[] = (raw.cards || []).map((c, idx) => ({
          id: c.id || `${deckId}-${idx + 1}`,
          deckId,
          imageUrl: `/decks/${entry.name}/${c.file}`,
        }));

        const coverFile = raw.cover || raw.cards?.[0]?.file || '';
        const info: DeckInfo = {
          id: deckId,
          name: raw.name || deckId,
          description: raw.description || '',
          author: raw.author || 'Custom Deck',
          coverUrl: coverFile ? `/decks/${entry.name}/${coverFile}` : '',
          cardCount: cards.length,
        };

        if (cards.length > 0) {
          this.decks.set(deckId, { info, cards });
        }
      } catch (err) {
        console.error(`[DeckLibrary] Failed to load deck ${entry.name}:`, err);
      }
    }
  }

  listDecks(): DeckInfo[] {
    return Array.from(this.decks.values()).map((d) => d.info);
  }

  getDefaultDeckIds(): string[] {
    return this.listDecks().map((d) => d.id);
  }

  getCardsForDecks(deckIds: string[]): Card[] {
    const result: Card[] = [];
    for (const id of deckIds) {
      const deck = this.decks.get(id);
      if (deck) {
        result.push(...deck.cards);
      }
    }
    return result;
  }
}
