# ✨ Dixit 2027

A celebrative living-room TV + mobile phone party game inspired by **Dixit**.  
Open the main table on your living room TV, and friends join right from their phones by scanning a QR code over home Wi-Fi—no app install required.

## Features
- **Living Room TV Host Table (`/host`)**: Celebrative midnight-indigo & champagne-gold design, instant Wi-Fi QR code, animated card-flip reveals, simultaneous vote tokens, animated score track, confetti victory podium, and toggleable synthesized festive audio.
- **Mobile Phone Controller (`/play/:code`)**: Private swipe/grid hand with full-screen artwork zoom, Storyteller typed or "Spoken Aloud" clues, decoy selection, secret voting with automatic self-vote protection, and seamless session reconnection if a phone sleeps or refreshes.
- **Full Official Dixit Rules**:
  - **3-Player Variant**: 7-card hands, non-storytellers submit 2 decoys each (5 cards on table).
  - **4–6 Player Classic**: 6-card hands, 1 decoy, 1 vote.
  - **7–12 Player Odyssey Mode**: 6-card hands, split or single vote (+1 bonus for guessing right with a single vote), decoy bonus capped at +3.
- **Pluggable Custom Decks**: Drop any new illustrated deck into `decks/<deck-id>/` and select or mix multiple decks right from the TV lobby!

## Quick Start (Party Night on Home Wi-Fi)

```bash
# 1. Install dependencies
npm install

# 2. Build for production (single-server mode)
npm run build

# 3. Start the party server
npm start
```

1. Open `http://localhost:3001/host` on the laptop/device connected to your living room TV (full-screen browser recommended).
2. Friends connect to the same home Wi-Fi and scan the **QR code** on the TV with their phone camera.
3. Once 3–12 guests have joined, hit **Start Celebration**!

### Development Mode
```bash
npm run dev
```
- TV Host: `http://localhost:5173/host`
- Run unit tests: `npm test`

## Adding Your Own Original Decks
See [DECK_GUIDE.md](./DECK_GUIDE.md) for how to drop in new custom card decks in seconds.
