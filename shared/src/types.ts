export interface Card {
  id: string;
  deckId: string;
  imageUrl: string;
}

export interface DeckInfo {
  id: string;
  name: string;
  description: string;
  author: string;
  coverUrl: string;
  cardCount: number;
}

export interface PlayerAvatar {
  id: string;
  emoji: string;
  color: string;
  label: string;
}

export const AVATARS: PlayerAvatar[] = [
  { id: 'champagne', emoji: '🥂', color: '#F5C451', label: 'Champagne' },
  { id: 'star', emoji: '✨', color: '#FF6B9D', label: 'Starlight' },
  { id: 'firework', emoji: '🎆', color: '#5EEAD4', label: 'Firework' },
  { id: 'crown', emoji: '👑', color: '#C084FC', label: 'Crown' },
  { id: 'fox', emoji: '🦊', color: '#FB923C', label: 'Fox' },
  { id: 'rabbit', emoji: '🐇', color: '#F472B6', label: 'Rabbit' },
  { id: 'owl', emoji: '🦉', color: '#60A5FA', label: 'Owl' },
  { id: 'dragon', emoji: '🐉', color: '#34D399', label: 'Dragon' },
  { id: 'cat', emoji: '🐱', color: '#FBBF24', label: 'Cat' },
  { id: 'butterfly', emoji: '🦋', color: '#818CF8', label: 'Butterfly' },
  { id: 'unicorn', emoji: '🦄', color: '#E879F9', label: 'Unicorn' },
  { id: 'comet', emoji: '☄️', color: '#38BDF8', label: 'Comet' },
];

export type GamePhase =
  | 'LOBBY'
  | 'STORYTELLER_CLUE'
  | 'DECOY_SUBMISSION'
  | 'VOTING'
  | 'REVEAL_SCORING'
  | 'GAME_OVER';

export interface GameSettings {
  targetScore: number; // default 30
  selectedDeckIds: string[];
  allowSpokenClues: boolean;
}

export interface Player {
  id: string;
  name: string;
  avatarId: string;
  /** Optional avatar image URL served by Express (e.g. /api/rooms/ABCD/avatar/<id>?v=1) */
  avatarImage?: string;
  color: string;
  score: number;
  connected: boolean;
  isBot?: boolean;
}

export interface SubmittedCard {
  card: Card;
  ownerId: string;
  slotIndex: number; // 0-based shuffled table position
}

export interface PublicTableCard {
  card: Card;
  slotIndex: number;
  /** Only populated during REVEAL_SCORING and GAME_OVER */
  ownerId?: string;
  isStorytellerCard?: boolean;
  voterIds?: string[];
}

export interface ScoreDelta {
  playerId: string;
  totalDelta: number;
  storytellerPoints: number;
  correctGuessPoints: number;
  decoyBonusPoints: number;
  odysseySingleVoteBonus: number;
  allOrNoneCompensation: number;
}

export type RoundOutcome = 'ALL_GUESSED' | 'NONE_GUESSED' | 'SOME_GUESSED';

export interface RoundSummary {
  roundNumber: number;
  storytellerId: string;
  storytellerCardId: string;
  clue: string;
  spokenAloud: boolean;
  outcome: RoundOutcome;
  deltas: Record<string, ScoreDelta>;
}

/** Public state broadcast to the Living Room TV and all clients */
export interface PublicGameState {
  roomCode: string;
  phase: GamePhase;
  roundNumber: number;
  settings: GameSettings;
  players: Player[];
  storytellerId: string | null;
  /** Next round's storyteller during REVEAL_SCORING (can pick a card to auto-start next round) */
  nextStorytellerId: string | null;
  /** True during REVEAL_SCORING when someone has reached targetScore and podium is about to appear */
  gameEndingSoon: boolean;
  clue: string;
  spokenAloud: boolean;
  /** Number of cards remaining in draw pile */
  drawPileCount: number;
  /** Player IDs who have completed their action in the current phase */
  readyPlayerIds: string[];
  /** Number of decoy cards each non-storyteller must submit (2 in 3-player mode, else 1) */
  decoysRequiredPerPlayer: number;
  /** Max votes allowed per non-storyteller (2 in 7+ player Odyssey mode, else 1) */
  maxVotesPerPlayer: number;
  /** Revealed cards on the table during VOTING / REVEAL_SCORING */
  tableCards: PublicTableCard[];
  /** Summary of the completed round during REVEAL_SCORING */
  lastRoundSummary: RoundSummary | null;
  /** Winner player IDs during GAME_OVER */
  winnerIds: string[];
}

/** Private state sent ONLY to a specific player's phone */
export interface PlayerPrivateState {
  playerId: string;
  hand: Card[];
  /** Card IDs this player has already submitted this round */
  submittedCardIds: string[];
  /** Full Card objects this player submitted this round (for Storyteller display) */
  submittedCards: Card[];
  /** Slot indices this player has voted for this round */
  votedSlotIndices: number[];
  /** Slot indices belonging to this player on the table (cannot vote for these) */
  ownTableSlotIndices: number[];
}

export interface ServerNetworkInfo {
  lanIp: string;
  port: number;
  joinBaseUrl: string;
  decks: DeckInfo[];
}
