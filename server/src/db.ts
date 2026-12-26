import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_AVATAR_CONFIG } from '../../shared/types.js';

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'geekchores.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','adult','kid')),
      password_hash TEXT,
      pin_hash TEXT,
      xp INTEGER NOT NULL DEFAULT 0,
      credits INTEGER NOT NULL DEFAULT 0,
      avatar_json TEXT NOT NULL,
      snake_high_score INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trusted_devices (
      token_hash TEXT PRIMARY KEY,
      last_seen TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_gear (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      gear_id TEXT NOT NULL,
      acquired_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, gear_id)
    );

    CREATE TABLE IF NOT EXISTS chores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'sparkles',
      xp_reward INTEGER NOT NULL DEFAULT 25,
      credit_reward INTEGER NOT NULL DEFAULT 20,
      assignment_type TEXT NOT NULL CHECK(assignment_type IN ('single','multi','rotating','family')),
      recurrence TEXT NOT NULL CHECK(recurrence IN ('daily','weekly','one_time')),
      approval_mode TEXT NOT NULL CHECK(approval_mode IN ('none','approval','photo')),
      all_household INTEGER NOT NULL DEFAULT 0,
      rotation_index INTEGER NOT NULL DEFAULT 0,
      is_standard INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      archived INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chore_assignments (
      chore_id INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (chore_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS chore_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chore_id INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cycle_key TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')),
      photo_filename TEXT,
      note TEXT,
      review_note TEXT,
      reward_granted INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_completions_lookup
      ON chore_completions(chore_id, user_id, cycle_key);

    CREATE TABLE IF NOT EXISTS family_cycle_rewards (
      chore_id INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      cycle_key TEXT NOT NULL,
      rewarded_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (chore_id, cycle_key)
    );

    CREATE TABLE IF NOT EXISTS real_rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'gift',
      price INTEGER NOT NULL DEFAULT 100,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reward_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reward_id INTEGER NOT NULL REFERENCES real_rewards(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cost INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','fulfilled','cancelled')) DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      fulfilled_at TEXT,
      fulfilled_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cents INTEGER NOT NULL,
      paid_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      paid_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- completion_id has no foreign key on purpose: this record outlives the chore.
    CREATE TABLE IF NOT EXISTS earnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      completion_id INTEGER NOT NULL UNIQUE,
      chore_title TEXT NOT NULL,
      day TEXT NOT NULL,
      xp INTEGER NOT NULL DEFAULT 0,
      credits INTEGER NOT NULL DEFAULT 0,
      cents INTEGER NOT NULL DEFAULT 0,
      payout_id INTEGER REFERENCES payouts(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_earnings_user_day ON earnings(user_id, day);

    CREATE TABLE IF NOT EXISTS streak_awards (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      days INTEGER NOT NULL,
      earned_on TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      target INTEGER NOT NULL,
      starts_on TEXT NOT NULL,
      ends_on TEXT NOT NULL,
      xp_reward INTEGER NOT NULL DEFAULT 0,
      credit_reward INTEGER NOT NULL DEFAULT 0,
      prize TEXT NOT NULL DEFAULT '',
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS arcade_plays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game TEXT NOT NULL,
      day TEXT NOT NULL,
      score INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_arcade_user_day ON arcade_plays(user_id, day);
  `);

  // Columns added in v1.2.
  addColumn('chores', 'allowance_cents', 'INTEGER NOT NULL DEFAULT 0');
  addColumn('users', 'best_streak', 'INTEGER NOT NULL DEFAULT 0');

  // Seed default settings if absent
  const upsertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  upsertSetting.run('household_name', 'Starfarer Base');
  upsertSetting.run('theme_id', 'galactic-quest');
  upsertSetting.run('timezone', process.env.TZ || 'America/New_York');
  upsertSetting.run('seeded_defaults', '0');
}

function addColumn(table: string, name: string, type: string): void {
  const columns = db.pragma(`table_info(${table})`) as { name: string }[];
  if (!columns.some((c) => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
}

export interface StandardChoreSeed {
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  xpReward: number;
  creditReward: number;
  assignmentType: 'single' | 'multi' | 'rotating' | 'family';
  recurrence: 'daily' | 'weekly' | 'one_time';
  approvalMode: 'none' | 'approval' | 'photo';
  allHousehold: boolean;
}

export const STANDARD_CHORES_SEED: StandardChoreSeed[] = [
  {
    title: 'Prep Your Sleep Pod',
    subtitle: 'Make Your Bed',
    description: 'Pull up blankets, straighten pillows, and clear clutter off your bed.',
    icon: 'bed',
    xpReward: 20,
    creditReward: 15,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'none',
    allHousehold: true,
  },
  {
    title: 'Clear the Mess Hall',
    subtitle: 'Clear & Wipe Dinner Table',
    description: 'Bring all dishes to the sink and wipe down the dining table.',
    icon: 'utensils',
    xpReward: 25,
    creditReward: 20,
    assignmentType: 'rotating',
    recurrence: 'daily',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Operate the Hydro-Washer',
    subtitle: 'Load or Empty Dishwasher',
    description: 'Load dirty dishes neatly or put away all clean dishes in their cabinets.',
    icon: 'droplets',
    xpReward: 30,
    creditReward: 25,
    assignmentType: 'rotating',
    recurrence: 'daily',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Sanitize Crew Quarters',
    subtitle: 'Tidy Bedroom Floor & Toys',
    description: 'Put away toys, books, and gear so the entire floor is clear for landing.',
    icon: 'sparkles',
    xpReward: 30,
    creditReward: 25,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'photo',
    allHousehold: true,
  },
  {
    title: 'Sort Space Laundry',
    subtitle: 'Put Dirty Clothes in Hamper',
    description: 'Collect all worn clothes and socks and deposit them into the laundry hamper.',
    icon: 'shirt',
    xpReward: 15,
    creditReward: 10,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'none',
    allHousehold: true,
  },
  {
    title: 'Fold Star Tunics',
    subtitle: 'Fold & Put Away Clean Laundry',
    description: 'Fold clean shirts, pants, and socks and place them neatly in drawers.',
    icon: 'layers',
    xpReward: 50,
    creditReward: 40,
    assignmentType: 'multi',
    recurrence: 'weekly',
    approvalMode: 'photo',
    allHousehold: true,
  },
  {
    title: 'Feed the Companion Creature',
    subtitle: 'Feed Pets & Refill Water',
    description: 'Serve fresh food and top off the water bowl for household pets.',
    icon: 'heart',
    xpReward: 20,
    creditReward: 15,
    assignmentType: 'rotating',
    recurrence: 'daily',
    approvalMode: 'none',
    allHousehold: true,
  },
  {
    title: 'Escort the Companion Creature',
    subtitle: 'Walk Pet or Clean Litter/Cage',
    description: 'Take the family dog for a walk or clean the pet habitat.',
    icon: 'compass',
    xpReward: 35,
    creditReward: 30,
    assignmentType: 'rotating',
    recurrence: 'daily',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Jettison Cargo Trash',
    subtitle: 'Take Out Trash & Recycling',
    description: 'Tie up full trash bags, replace liners, and haul bins to the curb or garage.',
    icon: 'trash',
    xpReward: 35,
    creditReward: 30,
    assignmentType: 'rotating',
    recurrence: 'weekly',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Sweep the Flight Deck',
    subtitle: 'Sweep or Vacuum Main Floor',
    description: 'Clear crumbs and dust from the kitchen, hallway, or living room floors.',
    icon: 'wind',
    xpReward: 45,
    creditReward: 35,
    assignmentType: 'rotating',
    recurrence: 'weekly',
    approvalMode: 'photo',
    allHousehold: true,
  },
  {
    title: 'Polish the Hygiene Bay',
    subtitle: 'Wipe Bathroom Sink & Mirror',
    description: 'Wipe toothpaste spots off the counter, faucet, and mirror.',
    icon: 'shield',
    xpReward: 40,
    creditReward: 35,
    assignmentType: 'rotating',
    recurrence: 'weekly',
    approvalMode: 'photo',
    allHousehold: true,
  },
  {
    title: 'Academy Study Session',
    subtitle: 'Complete Homework or Read 20 Min',
    description: 'Finish daily school assignments or read a book for at least 20 minutes.',
    icon: 'book',
    xpReward: 40,
    creditReward: 30,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Brush Plasma Chompers',
    subtitle: 'Brush Teeth Morning & Night',
    description: 'Brush thoroughly for 2 full minutes both morning and evening.',
    icon: 'sun',
    xpReward: 15,
    creditReward: 10,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'none',
    allHousehold: true,
  },
  {
    title: 'Pack Mission Satchel',
    subtitle: 'Prep Backpack & Next-Day Outfit',
    description: 'Pack homework, water bottle, and pick out clothes for tomorrow.',
    icon: 'backpack',
    xpReward: 20,
    creditReward: 15,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'none',
    allHousehold: true,
  },
  {
    title: 'Restock Food Rations',
    subtitle: 'Help Unpack & Put Away Groceries',
    description: 'Carry grocery bags inside and organize pantry and fridge items.',
    icon: 'package',
    xpReward: 40,
    creditReward: 35,
    assignmentType: 'family',
    recurrence: 'weekly',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Hydrate the Bio-Dome',
    subtitle: 'Water Indoor or Yard Plants',
    description: 'Check soil moisture and water household plants carefully.',
    icon: 'leaf',
    xpReward: 25,
    creditReward: 20,
    assignmentType: 'rotating',
    recurrence: 'weekly',
    approvalMode: 'photo',
    allHousehold: true,
  },
  {
    title: 'Clear the Starport Entry',
    subtitle: 'Organize Shoes & Hang Coats',
    description: 'Line up all shoes neatly by the door and hang up jackets and bags.',
    icon: 'door',
    xpReward: 20,
    creditReward: 15,
    assignmentType: 'multi',
    recurrence: 'daily',
    approvalMode: 'photo',
    allHousehold: true,
  },
  {
    title: 'Assist the Head Chef',
    subtitle: 'Help Prep or Cook a Meal',
    description: 'Wash veggies, stir, set the table, or help assemble a family dinner.',
    icon: 'flame',
    xpReward: 50,
    creditReward: 45,
    assignmentType: 'rotating',
    recurrence: 'weekly',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Decontaminate the Living Bay',
    subtitle: '15-Minute Family Living Room Reset',
    description: 'All crew members pitch in together to fold blankets, clear clutter, and tidy up!',
    icon: 'users',
    xpReward: 60,
    creditReward: 50,
    assignmentType: 'family',
    recurrence: 'weekly',
    approvalMode: 'approval',
    allHousehold: true,
  },
  {
    title: 'Wash the Family Cruiser',
    subtitle: 'Wash Car or Clean Out Interior',
    description: 'Clear trash from the car interior or help wash the exterior until it gleams.',
    icon: 'rocket',
    xpReward: 75,
    creditReward: 65,
    assignmentType: 'family',
    recurrence: 'weekly',
    approvalMode: 'photo',
    allHousehold: true,
  },
];

export const DEFAULT_REAL_REWARDS_SEED = [
  {
    name: '30 Minutes Later Bedtime',
    description: 'Stay up an extra 30 minutes past normal lights-out on a weekend night.',
    icon: 'moon',
    price: 120,
  },
  {
    name: 'Family Game Night Pick',
    description: 'Choose the board game or card game for the whole family to play.',
    icon: 'dice',
    price: 150,
  },
  {
    name: 'Family Movie Night Commander',
    description: 'Pick the feature movie and popcorn seasoning for movie night.',
    icon: 'film',
    price: 150,
  },
  {
    name: 'Choose Dinner Menu',
    description: 'Pick your favorite home-cooked meal or takeout night choice.',
    icon: 'utensils',
    price: 200,
  },
  {
    name: '30 Min Bonus Screen Time',
    description: 'Earn an extra half-hour of gaming or tablet time.',
    icon: 'gamepad',
    price: 100,
  },
  {
    name: 'Galactic Treat Run',
    description: 'Ice cream cone, bakery treat, or special snack of your choice.',
    icon: 'icecream',
    price: 180,
  },
  {
    name: 'One-Time Chore Pass',
    description: 'Skip one standard daily chore (excluding homework or teeth!).',
    icon: 'ticket',
    price: 250,
  },
];

export function seedInitialContent(adminUserId: number): void {
  const alreadySeeded = db
    .prepare("SELECT value FROM settings WHERE key = 'seeded_defaults'")
    .get() as { value: string } | undefined;

  if (alreadySeeded?.value === '1') {
    return;
  }

  const insertChore = db.prepare(`
    INSERT INTO chores (
      title, subtitle, description, icon, xp_reward, credit_reward,
      assignment_type, recurrence, approval_mode, all_household,
      rotation_index, is_standard, active, archived, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 1, 0, ?)
  `);

  const insertReward = db.prepare(`
    INSERT INTO real_rewards (name, description, icon, price, active)
    VALUES (?, ?, ?, ?, 1)
  `);

  const tx = db.transaction(() => {
    for (const c of STANDARD_CHORES_SEED) {
      insertChore.run(
        c.title,
        c.subtitle,
        c.description,
        c.icon,
        c.xpReward,
        c.creditReward,
        c.assignmentType,
        c.recurrence,
        c.approvalMode,
        c.allHousehold ? 1 : 0,
        adminUserId
      );
    }

    for (const r of DEFAULT_REAL_REWARDS_SEED) {
      insertReward.run(r.name, r.description, r.icon, r.price);
    }

    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded_defaults', '1')").run();
  });

  tx();
}

export function applyThemeToStandardChores(
  choreTitleMap?: Record<string, string>
): number {
  if (!choreTitleMap) return 0;
  const rows = db
    .prepare('SELECT id, subtitle FROM chores WHERE is_standard = 1')
    .all() as { id: number; subtitle: string }[];
  const update = db.prepare('UPDATE chores SET title = ? WHERE id = ?');
  let updated = 0;
  const tx = db.transaction(() => {
    for (const row of rows) {
      const nextTitle = choreTitleMap[row.subtitle];
      if (nextTitle) {
        update.run(nextTitle, row.id);
        updated++;
      }
    }
  });
  tx();
  return updated;
}

export function grantStarterGear(userId: number): void {
  const stmt = db.prepare(
    'INSERT OR IGNORE INTO user_gear (user_id, gear_id) VALUES (?, ?)'
  );
  stmt.run(userId, 'shirt_cadet_tunic');
  stmt.run(userId, 'pants_explorer_trousers');
}

export function logActivity(
  userId: number | null,
  eventType: string,
  message: string
): void {
  db.prepare(
    'INSERT INTO activity_log (user_id, event_type, message) VALUES (?, ?, ?)'
  ).run(userId, eventType, message);
}

export function getSetting(key: string, fallback = ''): string {
  const row = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(
    key,
    value
  );
}

export function parseAvatar(raw: string) {
  try {
    return { ...DEFAULT_AVATAR_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_AVATAR_CONFIG };
  }
}
