# GeekChores Theme Packs

GeekChores automatically discovers every standardized `*.json` theme pack placed in this `themes/` directory (and also checks `/data/themes/` inside the Docker volume for runtime drop-in themes!).

## Included Theme Packs

| File | Theme Name | Avatar Style | Currency | Level 5 Forge |
| --- | --- | --- | --- | --- |
| `galactic-quest.json` | Galactic Starfarer | `scifi` | Credits | Laser Sword Forge |
| `hero-academy.json` | Super Hero Academy | `hero` | Hero Tokens | Power Blade Forge |
| `dragons-wizards.json` | Realm of Dragons & Wizards | `fantasy` | Gold Coins | Dragon Staff Forge |
| `robot-workshop.json` | Robot Workshop | `robot` | Power Bolts | Hyper-Core Forge |

## Creating a New Drop-In Theme Pack

1. Copy any existing theme pack (for example `galactic-quest.json`) to a new file in `themes/`, such as `themes/pirate-cove.json`.
2. Change the top-level `"id"` (kebab-case, e.g. `"pirate-cove"`), `"name"`, `"tagline"`, `"palette"`, `"terminology"`, `"ranks"`, `"gearCatalog"`, and `"standardChoreTitles"`.
3. Keep the canonical gear IDs (`shirt_cadet_tunic`, `pants_explorer_trousers`, `hat_*`, `shirt_*`, `pants_*`, `ship_*`, and the 5 `part_*` forge parts) so family members keep all unlocked items seamlessly when switching between themes!
4. Choose an `"avatarStyle"` (`"scifi"`, `"hero"`, `"fantasy"`, or `"robot"`) to match the layered SVG avatar renderer.
5. **Drop it in**:
   - In development or a rebuild: save `your-theme.json` inside `themes/` and run `docker compose up -d --build`.
   - At runtime (no rebuild needed!): copy `your-theme.json` into `/data/themes/` inside the container volume—it appears immediately in **Command Bridge → Base & Themes**!

> **Public Repo Reminder:** Keep all theme names, ranks, gear, and descriptions 100% original and copyright-free.
