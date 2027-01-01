import {
  AVATARS,
  Card,
  GamePhase,
  GameSettings,
  Player,
  PlayerPrivateState,
  PublicGameState,
  PublicTableCard,
  RoundOutcome,
  RoundSummary,
  ScoreDelta,
  SubmittedCard,
} from './types.js';

export interface InternalGameState {
  roomCode: string;
  phase: GamePhase;
  roundNumber: number;
  settings: GameSettings;
  players: Player[];
  storytellerIndex: number;
  clue: string;
  spokenAloud: boolean;
  drawPile: Card[];
  discardPile: Card[];
  hands: Record<string, Card[]>;
  /** Cards submitted this round before or after shuffling */
  submissions: SubmittedCard[];
  /** Map of voterId -> array of voted slotIndices */
  votes: Record<string, number[]>;
  lastRoundSummary: RoundSummary | null;
  winnerIds: string[];
  deckExhausted: boolean;
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getHandSizeForPlayerCount(playerCount: number): number {
  return playerCount === 3 ? 7 : 6;
}

export function getDecoysRequired(playerCount: number): number {
  return playerCount === 3 ? 2 : 1;
}

export function getMaxVotesPerPlayer(playerCount: number): number {
  return playerCount >= 7 ? 2 : 1;
}

export function createInitialGameState(
  roomCode: string,
  defaultDeckIds: string[]
): InternalGameState {
  return {
    roomCode,
    phase: 'LOBBY',
    roundNumber: 0,
    settings: {
      targetScore: 30,
      selectedDeckIds: defaultDeckIds,
      allowSpokenClues: true,
    },
    players: [],
    storytellerIndex: 0,
    clue: '',
    spokenAloud: false,
    drawPile: [],
    discardPile: [],
    hands: {},
    submissions: [],
    votes: {},
    lastRoundSummary: null,
    winnerIds: [],
    deckExhausted: false,
  };
}

export function addPlayer(
  state: InternalGameState,
  id: string,
  name: string,
  avatarId?: string,
  avatarImage?: string
): Player {
  if (state.phase !== 'LOBBY') {
    throw new Error('Cannot join after the game has started.');
  }
  if (state.players.length >= 12) {
    throw new Error('Room is full (maximum 12 players).');
  }
  const trimmed = name.trim().slice(0, 18);
  if (!trimmed) {
    throw new Error('Please enter a player name.');
  }
  const usedAvatars = new Set(state.players.map((p) => p.avatarId));
  const chosenAvatar =
    AVATARS.find((a) => a.id === avatarId) ??
    AVATARS.find((a) => !usedAvatars.has(a.id)) ??
    AVATARS[state.players.length % AVATARS.length];

  const safeImage =
    avatarImage && (avatarImage.startsWith('/api/') || avatarImage.startsWith('data:image/')) && avatarImage.length < 180_000
      ? avatarImage
      : undefined;

  const player: Player = {
    id,
    name: trimmed,
    avatarId: chosenAvatar.id,
    avatarImage: safeImage,
    color: chosenAvatar.color,
    score: 0,
    connected: true,
  };
  state.players.push(player);
  return player;
}

export function removePlayer(state: InternalGameState, playerId: string): void {
  state.players = state.players.filter((p) => p.id !== playerId);
  delete state.hands[playerId];
}

export function updateSettings(
  state: InternalGameState,
  patch: Partial<GameSettings>
): void {
  if (state.phase !== 'LOBBY') {
    throw new Error('Settings can only be changed in the lobby.');
  }
  if (patch.targetScore !== undefined) {
    state.settings.targetScore = Math.max(10, Math.min(60, Math.round(patch.targetScore)));
  }
  if (patch.selectedDeckIds !== undefined && patch.selectedDeckIds.length > 0) {
    state.settings.selectedDeckIds = [...patch.selectedDeckIds];
  }
  if (patch.allowSpokenClues !== undefined) {
    state.settings.allowSpokenClues = patch.allowSpokenClues;
  }
}

export function startGame(
  state: InternalGameState,
  deckCards: Card[],
  rng: () => number = Math.random
): void {
  if (state.players.length < 3) {
    throw new Error('At least 3 players are needed to play Dixit 2027.');
  }
  const handSize = getHandSizeForPlayerCount(state.players.length);
  const minCardsNeeded = state.players.length * handSize;
  if (deckCards.length < minCardsNeeded) {
    throw new Error(
      `Not enough cards in selected deck(s). Need at least ${minCardsNeeded}, found ${deckCards.length}.`
    );
  }

  state.drawPile = shuffleArray(deckCards, rng);
  state.discardPile = [];
  state.hands = {};
  state.submissions = [];
  state.votes = {};
  state.lastRoundSummary = null;
  state.winnerIds = [];
  state.deckExhausted = false;
  state.roundNumber = 1;
  state.storytellerIndex = Math.floor(rng() * state.players.length);
  state.clue = '';
  state.spokenAloud = false;

  for (const player of state.players) {
    player.score = 0;
    state.hands[player.id] = state.drawPile.splice(0, handSize);
  }

  state.phase = 'STORYTELLER_CLUE';
}

export function getStoryteller(state: InternalGameState): Player | null {
  if (state.players.length === 0 || state.phase === 'LOBBY') return null;
  return state.players[state.storytellerIndex % state.players.length] ?? null;
}

export function getNextStoryteller(state: InternalGameState): Player | null {
  if (state.players.length === 0 || state.phase === 'LOBBY') return null;
  return state.players[(state.storytellerIndex + 1) % state.players.length] ?? null;
}

export function hasReachedWinningCondition(state: InternalGameState): boolean {
  if (state.players.length === 0) return false;
  if (state.deckExhausted) return true;
  const maxScore = Math.max(...state.players.map((p) => p.score));
  return maxScore >= state.settings.targetScore;
}

function refillHands(
  state: InternalGameState,
  rng: () => number = Math.random
): boolean {
  const handSize = getHandSizeForPlayerCount(state.players.length);
  const cardsNeeded = state.players.reduce(
    (sum, p) => sum + Math.max(0, handSize - (state.hands[p.id]?.length ?? 0)),
    0
  );

  if (state.drawPile.length < cardsNeeded) {
    if (state.drawPile.length + state.discardPile.length < cardsNeeded) {
      return false;
    }
    const reshuffled = shuffleArray(state.discardPile, rng);
    state.drawPile.push(...reshuffled);
    state.discardPile = [];
  }

  for (const p of state.players) {
    const hand = state.hands[p.id] ?? [];
    while (hand.length < handSize && state.drawPile.length > 0) {
      const card = state.drawPile.shift()!;
      hand.push(card);
    }
    state.hands[p.id] = hand;
  }
  return true;
}

export function submitStorytellerClue(
  state: InternalGameState,
  playerId: string,
  cardId: string,
  clue: string = '',
  spokenAloud: boolean = true,
  rng: () => number = Math.random
): void {
  // Seamless auto-next-round: if in REVEAL_SCORING and the NEXT storyteller locks in a card, advance automatically!
  if (state.phase === 'REVEAL_SCORING') {
    if (hasReachedWinningCondition(state)) {
      throw new Error('The game has already been won!');
    }
    const nextST = getNextStoryteller(state);
    if (!nextST || nextST.id !== playerId) {
      throw new Error('Waiting for the next Storyteller to pick a card.');
    }
    for (const sub of state.submissions) {
      state.discardPile.push(sub.card);
    }
    state.submissions = [];
    state.votes = {};
    if (!refillHands(state, rng)) {
      const maxScore = Math.max(...state.players.map((p) => p.score));
      state.winnerIds = state.players
        .filter((p) => p.score === maxScore)
        .map((p) => p.id);
      state.deckExhausted = true;
      state.phase = 'GAME_OVER';
      return;
    }
    state.roundNumber += 1;
    state.storytellerIndex = (state.storytellerIndex + 1) % state.players.length;
    state.phase = 'STORYTELLER_CLUE';
  }

  if (state.phase !== 'STORYTELLER_CLUE') {
    throw new Error('Not currently waiting for the Storyteller clue.');
  }
  const storyteller = getStoryteller(state);
  if (!storyteller || storyteller.id !== playerId) {
    throw new Error('Only the current Storyteller can submit the clue.');
  }
  const trimmedClue = clue.trim().slice(0, 120);

  const hand = state.hands[playerId] ?? [];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    throw new Error('Selected card is not in your hand.');
  }
  const [card] = hand.splice(cardIdx, 1);

  state.clue = trimmedClue;
  state.spokenAloud = spokenAloud || !trimmedClue;
  state.submissions = [{ card, ownerId: playerId, slotIndex: 0 }];
  state.votes = {};
  state.phase = 'DECOY_SUBMISSION';
}

export function submitDecoyCards(
  state: InternalGameState,
  playerId: string,
  cardIds: string[],
  rng: () => number = Math.random
): boolean {
  if (state.phase !== 'DECOY_SUBMISSION') {
    throw new Error('Not currently accepting decoy cards.');
  }
  const storyteller = getStoryteller(state);
  if (storyteller && storyteller.id === playerId) {
    throw new Error('The Storyteller does not submit a decoy card.');
  }
  const required = getDecoysRequired(state.players.length);
  const existingCount = state.submissions.filter((s) => s.ownerId === playerId).length;
  const remaining = required - existingCount;
  if (remaining <= 0) {
    throw new Error('You have already submitted your decoy card(s).');
  }

  const uniqueCardIds = Array.from(new Set(cardIds));
  if (uniqueCardIds.length === 0 || uniqueCardIds.length > remaining) {
    throw new Error(`Please select ${remaining} card(s).`);
  }

  const hand = state.hands[playerId] ?? [];
  // Validate all card IDs exist in hand before mutating
  for (const cid of uniqueCardIds) {
    if (!hand.some((c) => c.id === cid)) {
      throw new Error('Selected card is not in your hand.');
    }
  }

  for (const cid of uniqueCardIds) {
    const idx = hand.findIndex((c) => c.id === cid);
    const [card] = hand.splice(idx, 1);
    state.submissions.push({ card, ownerId: playerId, slotIndex: 0 });
  }

  // Check if all non-storytellers have submitted required decoys
  const expectedTotal = 1 + (state.players.length - 1) * required;
  if (state.submissions.length >= expectedTotal) {
    // Double-pass Fisher-Yates shuffle for thorough randomization on TV
    const shuffled = shuffleArray(shuffleArray(state.submissions, rng), rng);
    state.submissions = shuffled.map((sub, idx) => ({
      ...sub,
      slotIndex: idx,
    }));
    state.phase = 'VOTING';
    return true;
  }
  return false;
}

export function submitDecoyCard(
  state: InternalGameState,
  playerId: string,
  cardId: string,
  rng: () => number = Math.random
): boolean {
  return submitDecoyCards(state, playerId, [cardId], rng);
}

export function submitVote(
  state: InternalGameState,
  playerId: string,
  slotIndices: number[],
  rng: () => number = Math.random
): boolean {
  if (state.phase !== 'VOTING') {
    throw new Error('Not currently in the voting phase.');
  }
  const storyteller = getStoryteller(state);
  if (storyteller && storyteller.id === playerId) {
    throw new Error('The Storyteller does not vote.');
  }
  if (state.votes[playerId]) {
    throw new Error('You have already locked in your vote.');
  }

  const maxVotes = getMaxVotesPerPlayer(state.players.length);
  const uniqueSlots = Array.from(new Set(slotIndices));
  if (uniqueSlots.length < 1 || uniqueSlots.length > maxVotes) {
    throw new Error(`Please select between 1 and ${maxVotes} card(s).`);
  }

  for (const slot of uniqueSlots) {
    const sub = state.submissions.find((s) => s.slotIndex === slot);
    if (!sub) {
      throw new Error('Invalid card selection.');
    }
    if (sub.ownerId === playerId) {
      throw new Error('You cannot vote for your own card!');
    }
  }

  state.votes[playerId] = uniqueSlots;

  // Check if all non-storytellers have voted
  const nonStorytellerCount = state.players.length - 1;
  if (Object.keys(state.votes).length >= nonStorytellerCount) {
    scoreCurrentRound(state, rng);
    return true;
  }
  return false;
}

export function scoreCurrentRound(
  state: InternalGameState,
  rng: () => number = Math.random
): RoundSummary {
  const storyteller = getStoryteller(state);
  if (!storyteller) {
    throw new Error('No active storyteller.');
  }
  const storytellerSub = state.submissions.find((s) => s.ownerId === storyteller.id);
  if (!storytellerSub) {
    throw new Error('Storyteller card missing.');
  }

  const nonStorytellers = state.players.filter((p) => p.id !== storyteller.id);
  const maxVotes = getMaxVotesPerPlayer(state.players.length);
  const isOdysseyMode = maxVotes === 2;

  const correctVoterIds: string[] = [];
  for (const p of nonStorytellers) {
    const votedSlots = state.votes[p.id] ?? [];
    if (votedSlots.includes(storytellerSub.slotIndex)) {
      correctVoterIds.push(p.id);
    }
  }

  let outcome: RoundOutcome;
  if (correctVoterIds.length === 0) {
    outcome = 'NONE_GUESSED';
  } else if (correctVoterIds.length === nonStorytellers.length) {
    outcome = 'ALL_GUESSED';
  } else {
    outcome = 'SOME_GUESSED';
  }

  const deltas: Record<string, ScoreDelta> = {};
  for (const p of state.players) {
    deltas[p.id] = {
      playerId: p.id,
      totalDelta: 0,
      storytellerPoints: 0,
      correctGuessPoints: 0,
      decoyBonusPoints: 0,
      odysseySingleVoteBonus: 0,
      allOrNoneCompensation: 0,
    };
  }

  if (outcome === 'ALL_GUESSED' || outcome === 'NONE_GUESSED') {
    // Storyteller gets 0; all other players get +2
    for (const p of nonStorytellers) {
      deltas[p.id].allOrNoneCompensation = 2;
    }
  } else {
    // SOME_GUESSED: Storyteller gets +3; correct guessers get +3
    deltas[storyteller.id].storytellerPoints = 3;
    for (const voterId of correctVoterIds) {
      deltas[voterId].correctGuessPoints = 3;
      if (isOdysseyMode && (state.votes[voterId]?.length ?? 0) === 1) {
        deltas[voterId].odysseySingleVoteBonus = 1;
      }
    }
  }

  // Decoy bonus: +1 per vote cast on your decoy card(s), capped at +3 per player
  const decoyVoteCounts: Record<string, number> = {};
  for (const [voterId, votedSlots] of Object.entries(state.votes)) {
    for (const slot of votedSlots) {
      const sub = state.submissions.find((s) => s.slotIndex === slot);
      if (sub && sub.ownerId !== storyteller.id && sub.ownerId !== voterId) {
        decoyVoteCounts[sub.ownerId] = (decoyVoteCounts[sub.ownerId] ?? 0) + 1;
      }
    }
  }
  for (const [ownerId, count] of Object.entries(decoyVoteCounts)) {
    if (deltas[ownerId]) {
      deltas[ownerId].decoyBonusPoints = Math.min(3, count);
    }
  }

  // Apply deltas to player scores
  for (const p of state.players) {
    const d = deltas[p.id];
    d.totalDelta =
      d.storytellerPoints +
      d.correctGuessPoints +
      d.decoyBonusPoints +
      d.odysseySingleVoteBonus +
      d.allOrNoneCompensation;
    p.score += d.totalDelta;
  }

  const summary: RoundSummary = {
    roundNumber: state.roundNumber,
    storytellerId: storyteller.id,
    storytellerCardId: storytellerSub.card.id,
    clue: state.clue,
    spokenAloud: state.spokenAloud,
    outcome,
    deltas,
  };

  state.lastRoundSummary = summary;
  state.phase = 'REVEAL_SCORING';

  // Immediately top up hands so the next Storyteller can pick a card during REVEAL_SCORING to auto-start next round!
  if (!hasReachedWinningCondition(state)) {
    const ok = refillHands(state, rng);
    if (!ok) {
      // Check if discarding current table cards would allow refilling; if not, deck is exhausted
      const handSize = getHandSizeForPlayerCount(state.players.length);
      const needed = state.players.reduce(
        (sum, p) => sum + Math.max(0, handSize - (state.hands[p.id]?.length ?? 0)),
        0
      );
      if (state.drawPile.length + state.discardPile.length + state.submissions.length < needed) {
        state.deckExhausted = true;
      }
    }
  }

  return summary;
}

/**
 * Host recovery helper: automatically picks a random valid card or vote for a stalled/AFK player
 * so a dead phone or stepped-away guest never freezes the party.
 */
export function autoActForStalledPlayer(
  state: InternalGameState,
  playerId: string,
  rng: () => number = Math.random
): void {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new Error('Player not found.');

  if (state.phase === 'STORYTELLER_CLUE') {
    const st = getStoryteller(state);
    if (!st || st.id !== playerId) {
      throw new Error('This player is not the current Storyteller.');
    }
    const hand = state.hands[playerId] ?? [];
    if (hand.length === 0) throw new Error('Player has no cards in hand.');
    const pick = hand[Math.floor(rng() * hand.length)];
    submitStorytellerClue(state, playerId, pick.id, '', true, rng);
    return;
  }

  if (state.phase === 'DECOY_SUBMISSION') {
    const required = getDecoysRequired(state.players.length);
    const already = state.submissions.filter((s) => s.ownerId === playerId).length;
    const needed = required - already;
    if (needed <= 0) throw new Error('Player has already submitted decoy card(s).');
    const hand = state.hands[playerId] ?? [];
    if (hand.length < needed) throw new Error('Player does not have enough cards.');
    const shuffled = shuffleArray(hand, rng);
    const pickedIds = shuffled.slice(0, needed).map((c) => c.id);
    submitDecoyCards(state, playerId, pickedIds, rng);
    return;
  }

  if (state.phase === 'VOTING') {
    const st = getStoryteller(state);
    if (st && st.id === playerId) throw new Error('The Storyteller does not vote.');
    if (state.votes[playerId]) throw new Error('Player has already voted.');
    const validSlots = state.submissions
      .filter((s) => s.ownerId !== playerId)
      .map((s) => s.slotIndex);
    if (validSlots.length === 0) throw new Error('No valid cards to vote for.');
    const chosenSlot = validSlots[Math.floor(rng() * validSlots.length)];
    submitVote(state, playerId, [chosenSlot], rng);
    return;
  }

  if (state.phase === 'REVEAL_SCORING') {
    const nextSt = getNextStoryteller(state);
    if (!nextSt || nextSt.id !== playerId) {
      throw new Error('Only the next Storyteller can auto-start the next round.');
    }
    const hand = state.hands[playerId] ?? [];
    if (hand.length === 0) throw new Error('Player has no cards in hand.');
    const pick = hand[Math.floor(rng() * hand.length)];
    submitStorytellerClue(state, playerId, pick.id, '', true, rng);
    return;
  }

  throw new Error('Cannot auto-play in this phase.');
}

/**
 * Host recovery helper: cleanly removes a disconnected or departing player mid-game
 * (when more than 3 players remain) and advances the current phase if everyone else is ready.
 */
export function removePlayerMidGame(
  state: InternalGameState,
  playerId: string,
  rng: () => number = Math.random
): void {
  if (state.phase === 'LOBBY') {
    removePlayer(state, playerId);
    return;
  }
  if (state.players.length <= 3) {
    throw new Error(
      'Cannot remove a player with only 3 players left. Use Auto-Pick or return to Lobby.'
    );
  }
  const idx = state.players.findIndex((p) => p.id === playerId);
  if (idx === -1) throw new Error('Player not found.');

  const currentSt = getStoryteller(state);
  const wasStoryteller = currentSt?.id === playerId;

  // Discard their hand
  const hand = state.hands[playerId] ?? [];
  state.discardPile.push(...hand);
  delete state.hands[playerId];

  // Remove player & preserve storytellerIndex cleanly
  state.players.splice(idx, 1);
  if (idx < state.storytellerIndex) {
    state.storytellerIndex -= 1;
  }
  state.storytellerIndex = state.storytellerIndex % state.players.length;

  // Remove their votes
  delete state.votes[playerId];

  if (state.phase === 'STORYTELLER_CLUE') {
    // Next player in order is now automatically the Storyteller
    return;
  }

  if (state.phase === 'DECOY_SUBMISSION') {
    if (wasStoryteller) {
      // Return everyone's submitted cards back to their hands and restart clue phase with new Storyteller
      for (const sub of state.submissions) {
        if (sub.ownerId !== playerId && state.hands[sub.ownerId]) {
          state.hands[sub.ownerId].push(sub.card);
        } else {
          state.discardPile.push(sub.card);
        }
      }
      state.submissions = [];
      state.clue = '';
      state.phase = 'STORYTELLER_CLUE';
      return;
    }

    // Discard any decoys the removed player had submitted
    const removedSubs = state.submissions.filter((s) => s.ownerId === playerId);
    state.discardPile.push(...removedSubs.map((s) => s.card));
    state.submissions = state.submissions.filter((s) => s.ownerId !== playerId);

    // Check if all remaining non-storytellers are now done
    const required = getDecoysRequired(state.players.length);
    const activeSt = getStoryteller(state);
    const allReady = state.players.every((p) => {
      if (activeSt && p.id === activeSt.id) return true;
      return state.submissions.filter((s) => s.ownerId === p.id).length >= required;
    });
    if (allReady) {
      const shuffled = shuffleArray(shuffleArray(state.submissions, rng), rng);
      state.submissions = shuffled.map((sub, i) => ({ ...sub, slotIndex: i }));
      state.phase = 'VOTING';
    }
    return;
  }

  if (state.phase === 'VOTING') {
    if (wasStoryteller) {
      // Return cards and restart round cleanly
      for (const sub of state.submissions) {
        if (sub.ownerId !== playerId && state.hands[sub.ownerId]) {
          state.hands[sub.ownerId].push(sub.card);
        } else {
          state.discardPile.push(sub.card);
        }
      }
      state.submissions = [];
      state.votes = {};
      state.clue = '';
      state.phase = 'STORYTELLER_CLUE';
      return;
    }

    // Check if all remaining non-storytellers have already voted
    const activeSt = getStoryteller(state);
    const remainingNonSt = state.players.filter((p) => !activeSt || p.id !== activeSt.id);
    if (remainingNonSt.every((p) => Boolean(state.votes[p.id]))) {
      scoreCurrentRound(state, rng);
    }
  }
}

export function advanceToNextRound(
  state: InternalGameState,
  rng: () => number = Math.random
): 'NEXT_ROUND' | 'GAME_OVER' {
  if (state.phase !== 'REVEAL_SCORING') {
    throw new Error('Can only advance after scoring reveal.');
  }

  // Move played cards to discard pile
  for (const sub of state.submissions) {
    state.discardPile.push(sub.card);
  }
  state.submissions = [];
  state.votes = {};

  // Check target score win condition
  const maxScore = Math.max(...state.players.map((p) => p.score));
  if (maxScore >= state.settings.targetScore) {
    state.winnerIds = state.players
      .filter((p) => p.score === maxScore)
      .map((p) => p.id);
    state.phase = 'GAME_OVER';
    return 'GAME_OVER';
  }

  if (!refillHands(state, rng)) {
    state.winnerIds = state.players
      .filter((p) => p.score === maxScore)
      .map((p) => p.id);
    state.phase = 'GAME_OVER';
    return 'GAME_OVER';
  }

  state.roundNumber += 1;
  state.storytellerIndex = (state.storytellerIndex + 1) % state.players.length;
  state.clue = '';
  state.spokenAloud = false;
  state.phase = 'STORYTELLER_CLUE';
  return 'NEXT_ROUND';
}

export function resetToLobby(state: InternalGameState): void {
  state.phase = 'LOBBY';
  state.roundNumber = 0;
  state.clue = '';
  state.spokenAloud = false;
  state.drawPile = [];
  state.discardPile = [];
  state.hands = {};
  state.submissions = [];
  state.votes = {};
  state.lastRoundSummary = null;
  state.winnerIds = [];
  state.deckExhausted = false;
  for (const p of state.players) {
    p.score = 0;
  }
}

export function getPublicGameState(state: InternalGameState): PublicGameState {
  const storyteller = getStoryteller(state);
  const decoysRequired = getDecoysRequired(state.players.length);
  const maxVotes = getMaxVotesPerPlayer(state.players.length);

  const readyPlayerIds: string[] = [];
  if (state.phase === 'DECOY_SUBMISSION') {
    for (const p of state.players) {
      if (storyteller && p.id === storyteller.id) continue;
      const count = state.submissions.filter((s) => s.ownerId === p.id).length;
      if (count >= decoysRequired) readyPlayerIds.push(p.id);
    }
  } else if (state.phase === 'VOTING') {
    for (const voterId of Object.keys(state.votes)) {
      readyPlayerIds.push(voterId);
    }
  }

  const revealDetails =
    state.phase === 'REVEAL_SCORING' || state.phase === 'GAME_OVER';

  const tableCards: PublicTableCard[] =
    state.phase === 'VOTING' || revealDetails
      ? [...state.submissions]
          .sort((a, b) => a.slotIndex - b.slotIndex)
          .map((sub) => {
            const base: PublicTableCard = {
              card: sub.card,
              slotIndex: sub.slotIndex,
            };
            if (revealDetails) {
              base.ownerId = sub.ownerId;
              base.isStorytellerCard = storyteller?.id === sub.ownerId;
              base.voterIds = Object.entries(state.votes)
                .filter(([, slots]) => slots.includes(sub.slotIndex))
                .map(([voterId]) => voterId);
            }
            return base;
          })
      : [];

  const gameEndingSoon =
    state.phase === 'REVEAL_SCORING' && hasReachedWinningCondition(state);
  const nextStoryteller =
    state.phase === 'REVEAL_SCORING' && !gameEndingSoon
      ? getNextStoryteller(state)
      : null;

  return {
    roomCode: state.roomCode,
    phase: state.phase,
    roundNumber: state.roundNumber,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    storytellerId: storyteller?.id ?? null,
    nextStorytellerId: nextStoryteller?.id ?? null,
    gameEndingSoon,
    clue: state.clue,
    spokenAloud: state.spokenAloud,
    drawPileCount: state.drawPile.length,
    readyPlayerIds,
    decoysRequiredPerPlayer: decoysRequired,
    maxVotesPerPlayer: maxVotes,
    tableCards,
    lastRoundSummary: state.lastRoundSummary,
    winnerIds: [...state.winnerIds],
  };
}

export function getPlayerPrivateState(
  state: InternalGameState,
  playerId: string
): PlayerPrivateState {
  const hand = state.hands[playerId] ?? [];
  const submittedCards = state.submissions
    .filter((s) => s.ownerId === playerId)
    .map((s) => s.card);
  const submittedCardIds = submittedCards.map((c) => c.id);
  const votedSlotIndices = state.votes[playerId] ?? [];
  const ownTableSlotIndices =
    state.phase === 'VOTING' ||
    state.phase === 'REVEAL_SCORING' ||
    state.phase === 'GAME_OVER'
      ? state.submissions
          .filter((s) => s.ownerId === playerId)
          .map((s) => s.slotIndex)
      : [];

  return {
    playerId,
    hand: [...hand],
    submittedCardIds,
    submittedCards,
    votedSlotIndices: [...votedSlotIndices],
    ownTableSlotIndices,
  };
}
