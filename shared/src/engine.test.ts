import { describe, expect, it } from 'vitest';
import {
  addPlayer,
  advanceToNextRound,
  autoActForStalledPlayer,
  createInitialGameState,
  getPublicGameState,
  getStoryteller,
  removePlayerMidGame,
  startGame,
  submitDecoyCard,
  submitDecoyCards,
  submitStorytellerClue,
  submitVote,
} from './engine.js';
import { Card } from './types.js';

function makeDeck(count: number): Card[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `card-${i + 1}`,
    deckId: 'test',
    imageUrl: `/decks/test/card-${i + 1}.webp`,
  }));
}

// Deterministic RNG that always picks index 0
const zeroRng = () => 0;

describe('Dixit 2027 Game Engine', () => {
  it('scores SOME_GUESSED with decoy bonus correctly (4 players)', () => {
    const state = createInitialGameState('ABCD', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');
    addPlayer(state, 'p4', 'Dave');

    startGame(state, makeDeck(60), zeroRng);
    expect(state.phase).toBe('STORYTELLER_CLUE');
    const st = getStoryteller(state)!;
    expect(st.id).toBe('p1');
    expect(state.hands['p1']).toHaveLength(6);

    // Storyteller submits card
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id, 'Midnight Toast', false);
    expect(state.phase).toBe('DECOY_SUBMISSION');

    // Others submit decoys
    expect(submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng)).toBe(false);
    expect(submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng)).toBe(false);
    expect(submitDecoyCard(state, 'p4', state.hands['p4'][0].id, zeroRng)).toBe(true);
    expect(state.phase).toBe('VOTING');

    const stSlot = state.submissions.find((s) => s.ownerId === 'p1')!.slotIndex;
    const bobSlot = state.submissions.find((s) => s.ownerId === 'p2')!.slotIndex;

    // Self-vote should throw
    expect(() => submitVote(state, 'p2', [bobSlot])).toThrow(/own card/i);

    // Bob guesses Storyteller; Carol and Dave fall for Bob's decoy
    submitVote(state, 'p2', [stSlot]);
    submitVote(state, 'p3', [bobSlot]);
    const done = submitVote(state, 'p4', [bobSlot]);
    expect(done).toBe(true);
    expect(state.phase).toBe('REVEAL_SCORING');

    expect(state.lastRoundSummary?.outcome).toBe('SOME_GUESSED');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(3); // Storyteller +3
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(5); // +3 correct +2 decoy bonus
    expect(state.players.find((p) => p.id === 'p3')?.score).toBe(0);
    expect(state.players.find((p) => p.id === 'p4')?.score).toBe(0);
  });

  it('scores ALL_GUESSED correctly (Storyteller 0, others +2)', () => {
    const state = createInitialGameState('ABCD', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');
    addPlayer(state, 'p4', 'Dave');

    startGame(state, makeDeck(60), zeroRng);
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id, 'Too Obvious', false);
    submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng);
    submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng);
    submitDecoyCard(state, 'p4', state.hands['p4'][0].id, zeroRng);

    const stSlot = state.submissions.find((s) => s.ownerId === 'p1')!.slotIndex;
    submitVote(state, 'p2', [stSlot]);
    submitVote(state, 'p3', [stSlot]);
    submitVote(state, 'p4', [stSlot]);

    expect(state.lastRoundSummary?.outcome).toBe('ALL_GUESSED');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(0);
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(2);
    expect(state.players.find((p) => p.id === 'p3')?.score).toBe(2);
    expect(state.players.find((p) => p.id === 'p4')?.score).toBe(2);
  });

  it('supports 3-player variant (7 cards in hand, 2 decoys each)', () => {
    const state = createInitialGameState('TRIO', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');

    startGame(state, makeDeck(60), zeroRng);
    expect(state.hands['p1']).toHaveLength(7);

    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id, 'Trio Clue', false);
    expect(submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng)).toBe(false);
    expect(submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng)).toBe(false);
    expect(submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng)).toBe(false);
    expect(submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng)).toBe(true);
    expect(state.submissions).toHaveLength(5);
    expect(state.phase).toBe('VOTING');
  });

  it('supports 7-player Odyssey mode with 1-vote bonus and caps decoy bonus at 3', () => {
    const state = createInitialGameState('ODYS', ['test']);
    for (let i = 1; i <= 7; i++) {
      addPlayer(state, `p${i}`, `Player ${i}`);
    }
    startGame(state, makeDeck(60), zeroRng);
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id, 'Party', false);
    for (let i = 2; i <= 7; i++) {
      submitDecoyCard(state, `p${i}`, state.hands[`p${i}`][0].id, zeroRng);
    }

    const stSlot = state.submissions.find((s) => s.ownerId === 'p1')!.slotIndex;
    const p2Slot = state.submissions.find((s) => s.ownerId === 'p2')!.slotIndex;

    // p2 guesses storyteller with 1 vote -> +3 +1 Odyssey bonus = +4, PLUS 5 players vote for p2 -> capped at +3 = 7 total!
    submitVote(state, 'p2', [stSlot]);
    // p3..p7 all vote for p2's decoy (5 votes -> capped at 3)
    for (let i = 3; i <= 7; i++) {
      submitVote(state, `p${i}`, [p2Slot]);
    }

    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(3);
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(7);
  });

  it('triggers GAME_OVER when target score is reached', () => {
    const state = createInitialGameState('WIN1', ['test']);
    state.settings.targetScore = 3;
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');
    addPlayer(state, 'p4', 'Dave');

    startGame(state, makeDeck(60), zeroRng);
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id, 'Win', false);
    submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng);
    submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng);
    submitDecoyCard(state, 'p4', state.hands['p4'][0].id, zeroRng);

    const stSlot = state.submissions.find((s) => s.ownerId === 'p1')!.slotIndex;
    const p3Slot = state.submissions.find((s) => s.ownerId === 'p3')!.slotIndex;
    submitVote(state, 'p2', [stSlot]);
    submitVote(state, 'p3', [stSlot]);
    submitVote(state, 'p4', [p3Slot]);

    const res = advanceToNextRound(state, zeroRng);
    expect(res).toBe('GAME_OVER');
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerIds).toEqual(['p3']); // p3 has 4 pts (3 + 1 decoy)
  });

  it('auto-starts next round when next Storyteller locks in a card during REVEAL_SCORING and supports atomic 2-card decoy submit', () => {
    const state = createInitialGameState('AUTO', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');

    startGame(state, makeDeck(60), zeroRng);
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id);
    expect(submitDecoyCards(state, 'p2', [state.hands['p2'][0].id, state.hands['p2'][1].id], zeroRng)).toBe(false);
    expect(submitDecoyCards(state, 'p3', [state.hands['p3'][0].id, state.hands['p3'][1].id], zeroRng)).toBe(true);
    expect(state.phase).toBe('VOTING');

    const stSlot = state.submissions.find((s) => s.ownerId === 'p1')!.slotIndex;
    const bobSlot = state.submissions.find((s) => s.ownerId === 'p2')!.slotIndex;
    submitVote(state, 'p2', [stSlot]);
    submitVote(state, 'p3', [bobSlot]);
    expect(state.phase).toBe('REVEAL_SCORING');
    // Hands should already be refilled to 7 so next Storyteller (p2) can immediately pick a card!
    expect(state.hands['p2']).toHaveLength(7);

    // Next Storyteller (p2) locks in a card directly during REVEAL_SCORING -> auto-starts Round 2!
    submitStorytellerClue(state, 'p2', state.hands['p2'][0].id);
    expect(state.roundNumber).toBe(2);
    expect(state.phase).toBe('DECOY_SUBMISSION');
    expect(getStoryteller(state)?.id).toBe('p2');
  });

  it('unblocks stalled phases via autoActForStalledPlayer across all active phases', () => {
    const state = createInitialGameState('AFK1', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');
    addPlayer(state, 'p4', 'Dave');

    startGame(state, makeDeck(60), zeroRng);
    autoActForStalledPlayer(state, 'p1', zeroRng);
    expect(state.phase).toBe('DECOY_SUBMISSION');

    autoActForStalledPlayer(state, 'p2', zeroRng);
    autoActForStalledPlayer(state, 'p3', zeroRng);
    autoActForStalledPlayer(state, 'p4', zeroRng);
    expect(state.phase).toBe('VOTING');

    autoActForStalledPlayer(state, 'p2', zeroRng);
    autoActForStalledPlayer(state, 'p3', zeroRng);
    autoActForStalledPlayer(state, 'p4', zeroRng);
    expect(state.phase).toBe('REVEAL_SCORING');

    autoActForStalledPlayer(state, 'p2', zeroRng);
    expect(state.roundNumber).toBe(2);
    expect(state.phase).toBe('DECOY_SUBMISSION');
    expect(getStoryteller(state)?.id).toBe('p2');
  });

  it('cleanly removes a disconnected player mid-game and advances phase if remaining players are ready', () => {
    const state = createInitialGameState('KICK', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');
    addPlayer(state, 'p4', 'Dave');
    addPlayer(state, 'p5', 'Eve');

    startGame(state, makeDeck(60), zeroRng);
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id);
    submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng);
    submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng);
    submitDecoyCard(state, 'p4', state.hands['p4'][0].id, zeroRng);
    // p5 disconnects before submitting decoy -> host removes p5 -> voting begins immediately!
    removePlayerMidGame(state, 'p5', zeroRng);
    expect(state.players).toHaveLength(4);
    expect(state.phase).toBe('VOTING');

    // Remove one more to reach 3 players, then verify removing below 3 throws
    removePlayerMidGame(state, 'p4', zeroRng);
    expect(state.players).toHaveLength(3);
    expect(() => removePlayerMidGame(state, 'p3', zeroRng)).toThrow(/only 3 players/i);
  });

  it('marks gameEndingSoon when deck + discard is exhausted after scoring', () => {
    const state = createInitialGameState('EXH1', ['test']);
    addPlayer(state, 'p1', 'Alice');
    addPlayer(state, 'p2', 'Bob');
    addPlayer(state, 'p3', 'Carol');
    addPlayer(state, 'p4', 'Dave');

    startGame(state, makeDeck(24), zeroRng);
    submitStorytellerClue(state, 'p1', state.hands['p1'][0].id);
    submitDecoyCard(state, 'p2', state.hands['p2'][0].id, zeroRng);
    submitDecoyCard(state, 'p3', state.hands['p3'][0].id, zeroRng);
    submitDecoyCard(state, 'p4', state.hands['p4'][0].id, zeroRng);
    state.hands['p4'].pop();

    const stSlot = state.submissions.find((s) => s.ownerId === 'p1')!.slotIndex;
    submitVote(state, 'p2', [stSlot], zeroRng);
    submitVote(state, 'p3', [stSlot], zeroRng);
    submitVote(state, 'p4', [stSlot], zeroRng);

    const pub = getPublicGameState(state);
    expect(pub.phase).toBe('REVEAL_SCORING');
    expect(pub.gameEndingSoon).toBe(true);
    expect(pub.nextStorytellerId).toBeNull();
  });
});
