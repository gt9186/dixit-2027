# Adding Custom Decks to Dixit 2027

Dixit 2027 automatically discovers every deck folder inside `decks/`. You can have as many decks as you like and even mix multiple decks together in the TV lobby!

## Folder Structure

```text
decks/
  my-new-deck/
    manifest.json
    images/
      card_01.webp
      card_02.webp
      ...
```

- **Recommended aspect ratio:** `2:3` (portrait, e.g., `600×900` or `400×600`).
- **Supported formats:** `.webp`, `.png`, `.jpg`, `.jpeg`.
- **Minimum cards:** At least 36–60 cards recommended for 4–6 players (more cards = richer variety).

## `manifest.json` Example

```json
{
  "id": "my-new-deck",
  "name": "Starlight Dreams",
  "description": "Original illustrated collection for party night.",
  "author": "Your Name",
  "cover": "images/card_01.webp",
  "cards": [
    { "id": "starlight-01", "file": "images/card_01.webp" },
    { "id": "starlight-02", "file": "images/card_02.webp" }
  ]
}
```

Once added, refresh the TV Host lobby—your new deck appears immediately in the **Active Card Decks** selector!
