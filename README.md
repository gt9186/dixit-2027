# ✨ Dixit 2027

A bright, family-friendly living-room TV + mobile phone party game inspired by **Dixit**.  
Open the main table on your living room TV, and friends join from their phones by scanning a QR code over home Wi-Fi—snap a selfie, enter your name, and play with zero app install.

## Features
- **Living Room TV Host Table (`/host`):** Warm sunlit storybook palette, custom **Dixit 2027** logo, giant Wi-Fi QR code, light-mood background music + sound effects, two-stage full-screen **Card Reveal** → **Winding 0→30 Journey Map** with step-by-step hopping selfie characters, confetti winner podium, and a **Players (AFK Recovery)** drawer so a dead phone never stalls the night.
- **Mobile Phone Controller (`/play/:code`):** Native front-camera selfie capture (with automatic gender-inferred cartoon head fallback), private hand with full-screen artwork zoom + one-tap select, spoken-aloud living-room storytelling flow (Storyteller sees only their locked card while giving their clue), atomic 2-card selection in 3-player mode, secret voting with self-vote protection, and automatic session reconnection.
- **Hands-Free Round Flow:** No need to walk over to the laptop between rounds—the next round automatically starts as soon as the **next Storyteller** locks in their card on their phone, and reaching **30 points** automatically crowns the winner after the final hop.
- **Full Official Dixit Rules:**
  - **3-Player Variant:** 7-card hands, non-storytellers submit 2 decoys each (confirmed together).
  - **4–6 Player Classic:** 6-card hands, 1 decoy, 1 vote.
  - **7–12 Player Odyssey Mode:** 6-card hands, split or single vote (+1 bonus for guessing right with a single vote), decoy bonus capped at +3.
- **Local Private Decks:** Drop your illustrated deck into `decks/<deck-id>/` following [DECK_GUIDE.md](./DECK_GUIDE.md) (deck images stay local via `.gitignore`).

## Quick Start (Party Night on Home Wi-Fi)

```bash
# 1. Install dependencies
npm install

# 2. Verify tests & build for production
npm run check

# 3. Start the party server
npm start
```

On Windows, you can simply double-click **`START_DIXIT_2027.bat`** (see [WINDOWS_SETUP.md](./WINDOWS_SETUP.md)).

1. Open `http://localhost:3001/host` in full screen on your living room TV.
2. Friends on the same home Wi-Fi scan the **QR code**, snap a selfie, and enter their name.
3. Once 3–12 players have joined, press **START GAME!**

### Development Mode
```bash
npm run dev
```
- TV Host: `http://localhost:5173/host`
- Run tests + build check: `npm run check`
