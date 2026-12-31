# Dixit 2027 — Windows PC Setup Guide

This package is pre-built and includes **all 600 illustrated cards** in `decks/dixit-2027/`.

## Quick Start (Double-Click)
1. **Unzip** `Dixit-2027-PC.zip` to any folder (e.g., `Desktop\dixit-2027`).
2. Make sure **Node.js (v20+ LTS)** is installed (`node -v`). If not, install it from https://nodejs.org/.
3. Double-click **`START_DIXIT_2027.bat`** (or run the terminal commands below).
   - On first run, it automatically installs Windows packages (`npm install`), launches the server on port `3001`, and opens the TV screen at `http://localhost:3001/host`.
4. **IMPORTANT — Windows Firewall:** When Windows Defender Firewall pops up, check **Private networks** and click **Allow access** so phones on the home Wi-Fi can connect!

## Manual / Agent Setup Commands (PowerShell or Command Prompt)
```powershell
cd path\to\dixit-2027
npm install
npm start
```
Then open **`http://localhost:3001/host`** in full-screen Chrome or Edge (press `F11`) on the living room TV.

## If Phones Cannot Open the QR Code on Windows
Windows Firewall sometimes blocks incoming LAN traffic to Node.js on port `3001`. Run this once in an **Administrator PowerShell**:
```powershell
New-NetFirewallRule -DisplayName "Dixit 2027 Party Server" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Private
```
Also verify the Windows Wi-Fi network profile is set to **Private** (Settings → Network & internet → Wi-Fi → your network → **Private network**), and that all phones are on the **same Wi-Fi** (not Guest Wi-Fi or cellular data).

## Playing the Game
1. Open `http://localhost:3001/host` on the TV laptop.
2. Friends scan the **QR code** with their phone camera, snap a selfie, enter their name, and join.
3. Once 3–12 players are in, click **START GAME!**.
4. After each round's card reveal, click **Show Journey Map →** (or press `Space`/`Enter`) to watch everyone's selfie characters hop along the 0→30 path!
5. The next round starts automatically as soon as the **next Storyteller** locks in their card on their phone.
