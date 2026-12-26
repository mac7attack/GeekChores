# GeekChores

A self-hosted RPG household chore tracker and rewards web app built for families, tablets, and phones. Complete missions, earn XP and themed currency, customize layered SVG avatars with gear and companions, redeem real-life family rewards, unlock the Level 5 **Forge** Snake mini-game, and switch between drop-in geeky theme packs anytime!

## What's New

### v1.3.1 — Easier on tablets
- The whole menu fits on a tablet without scrolling. Buttons and small text are bigger, and mission cards no longer run past the edge on phones.

### v1.3 — Family code
- A code typed once per tablet hides your family's names from anyone else who finds the site. It is off until you set it.

### v1.2 — Streaks, family quests, allowance and arcade
- **Streaks**: Finish at least one chore a day to build a streak. One missed day each week (Monday to Sunday) is a rest day and doesn't end it. Bonus credits at 3, 7, 14, 30, 60 and 100 days.
- **Family quests**: Parents set a shared goal, such as 20 chores in 7 days. Every finished chore counts, and everyone gets the reward. Add a real-life prize if you like.
- **Allowance**: Give any chore a dollar amount. Each kid who finishes it is owed that much, after approval if the chore needs it. Parents pay in real life, then mark it paid, with undo. The app never moves money. Kids see only their own amounts.
- **Arcade**: Memory Match, Gem Catch and Code Breaker. Each chore finished today earns 2 plays.
- Streaks, quests and money owed stay correct when a chore is deleted.
- Upgrading keeps all data and adds the new tables on first start. Back up the `geekchores_data` volume first.

### v1.1.1 — Security fixes
- Repeated wrong passwords or PINs now make that account wait, starting at 30 seconds and doubling up to an hour.
- Changing a password, PIN or role, or deactivating someone, signs out their devices.
- New passwords need at least 8 characters. Existing passwords keep working.
- Deleting a real-life reward refunds redemptions that were still waiting.
- Chore photos are deleted together with their chore or crew member.
- Added a content security policy, pinned dependencies and server tests (`npm test`).

### v1.1 — Standardized Drop-In Theme Packs
- **New `themes/` Folder & JSON Schema**: Themes are now self-contained standardized JSON packs ([themes/theme.schema.json](themes/theme.schema.json), [themes/README.md](themes/README.md)) automatically discovered from `themes/`—or hot-dropped into `/data/themes/` at runtime with zero rebuild or restart!
- **3 Brand-New Theme Packs** (4 included total):
  - **Galactic Starfarer** (`galactic-quest.json`): Credits, Starships, and the Laser Sword Forge.
  - **Super Hero Academy** (`hero-academy.json`): Hero Tokens, Hero Masks/Capes, Hero Vehicles, and the Power Blade Forge.
  - **Realm of Dragons & Wizards** (`dragons-wizards.json`): Gold Coins, Wizard Hats & Knight Helms, Mythical Mounts (Dragon, Phoenix, Griffin), and the Enchanted Dragon Staff Forge.
  - **Robot Workshop** (`robot-workshop.json`): Power Bolts, Sensor Domes & Engineer Goggles, Companion Bots (Hover Drone, Quad-Bot, Mecha), and the Hyper-Core Ion Blade Forge.
- **Instant Admin Theme Switcher**: Choose your starting theme in the first-run Setup Wizard or switch themes live in **Command → Base & Themes**, with an option to automatically re-theme the 20 standard chore titles while keeping all XP, levels, balances, custom chores, and unlocked gear intact.
- **Theme-Aware SVG Avatars & Dynamic Palette**: Switching themes updates CSS colors, UI terminology, rank titles, gear catalogs, layered SVG outfits/companions, and Level 5 forged weapons instantly.

### v1.0 — Initial Release
- Household roster (Admin, Adults, Kids), Family Avatar Picker kiosk with optional kid PINs, 20 pre-populated standard chores, single/multi/rotating/family chores, tablet camera photo validation, approval queue, real-life rewards shop, layered SVG Avatar Hangar, and Level 5 Snake Forge mini-game.

## Features

- **Household Roster & Roles**: Admin can add **Adults (Parents)** and **Kids**—everyone gets a customizable RPG avatar and can be assigned chores.
- **Family Code**: Set one under Settings and each tablet or browser asks for it once. Until then it shows no names, and only a parent's username and password work. No email needed. Changing the code signs out every other device.
- **Tablet-Friendly Family Sign-In**: Avatar Picker kiosk with optional 4-digit PIN (or 1-tap sign-in) for kids and password protection for adults/admins.
- **20 Pre-Populated Standard Missions**: Ready out of the box on first launch, and fully editable alongside unlimited custom chores created by Admins and Parents.
- **Flexible Assignment & Schedule Modes**:
  - **Single Explorer** or **Multiple Explorers**
  - **Rotating Duty** (automatically advances to the next person in order upon completion)
  - **Family Squad Mission** (everyone in the squad must finish before everyone earns the reward)
  - **Daily**, **Weekly**, and **One-Time** schedules
- **Approval & Camera Photo Validation**: Choose Instant Complete, Parent Approval, or **Photo Proof** (kids snap a photo right from a tablet camera and upload it for parent inspection).
- **RPG Progression & Layered SVG Avatar Hangar**: Earn XP to level up through Galactic Ranks and spend Credits on Hats/Helmets, Shirts/Tunics, Pants/Boots, Starships, and Laser Sword Parts—all rendered live on your SVG character.
- **Real-Life Rewards Shop**: Redeem Credits for family perks (e.g., *30 Minutes Later Bedtime*, *Family Game Night Pick*, *Choose Dinner Menu*) with a parent fulfillment queue.
- **Level 5 Laser Sword Forge (Snake Mini-Game)**: Reach **Level 5** and collect all **5 Laser Sword parts** to unlock the **Plasma Conduit Snake** mini-game (keyboard, touch-swipe, and on-screen D-pad). Win to forge and equip your glowing custom Laser Sword!
- **Streaks, Family Quests, Allowance and Arcade**: See v1.2 above.
- **Drop-In Theme Packs (`themes/`)**: Includes 4 ready-to-use themes (**Galactic Starfarer**, **Super Hero Academy**, **Realm of Dragons & Wizards**, and **Robot Workshop**) with instant admin theme switching, theme-aware SVG avatars/companions/weapons, and automatic discovery of any new standardized `*.json` theme pack dropped into `themes/` (or `/data/themes/` at runtime!). See [themes/README.md](themes/README.md) to author your own.

## Quick Start (Docker Compose)

1. Copy the example environment file and set a strong `SESSION_SECRET`:

   ```bash
   cp .env.example .env
   ```

2. Ensure your external Docker network exists (or update `compose.yaml` to match your tunnel network):

   ```bash
   docker network create caswelling_net
   ```

   *(Skip if your `cloudflared` network already exists.)*

3. Build and deploy:

   ```bash
   docker compose up -d --build
   ```

4. Check status and logs:

   ```bash
   docker compose ps
   docker compose logs -f
   ```

5. Open `http://127.0.0.1:8092` (or your Cloudflare Tunnel hostname) and complete the first-run **Admin Commander** setup wizard.

## Cloudflare Tunnel Configuration

Because the `geekchores` container attaches to the `caswelling_net` Docker network alongside `cloudflared`, add a **Public Hostname** route in Cloudflare Zero Trust (`Networks -> Tunnels -> Your Tunnel -> Public Hostname -> Add a public hostname`):

| Field | Value |
| --- | --- |
| **Subdomain** | `chores` *(or `geekchores`, whatever you prefer)* |
| **Domain** | *Your Cloudflare domain* |
| **Service Type** | `HTTP` |
| **URL** | `geekchores:8080` |

> **Tip:** Using HTTPS via Cloudflare Tunnel also enables direct tablet/mobile camera access (`capture="environment"`) across all iOS/Android browsers.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8080` | Internal HTTP port inside the container |
| `HOST_PORT` | `8092` | Localhost port mapped on the Docker host (`127.0.0.1:HOST_PORT:8080`) |
| `SESSION_SECRET` | *(required)* | Random secret string for session security |
| `TZ` | `America/New_York` | Default IANA timezone for daily/weekly chore resets |
| `DATA_DIR` | `/data` | Persistent directory for SQLite DB (`geekchores.db`) and uploaded photos |

## Tech Stack

- **Backend**: Node.js 22, Express, TypeScript, SQLite (`better-sqlite3`), Multer
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, HTML5 Canvas Snake Engine
- **Deployment**: Multi-stage Docker image with non-root user and persistent named volume

## License

MIT
