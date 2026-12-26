import fs from 'node:fs';
import path from 'node:path';
import { db, UPLOADS_DIR } from './db.js';

/** Photo files that belong to a chore's or a user's completions. */
export function photosFor(column: 'chore_id' | 'user_id', id: number): string[] {
  const rows = db
    .prepare(`SELECT photo_filename AS f FROM chore_completions WHERE ${column} = ? AND photo_filename IS NOT NULL`)
    .all(id) as { f: string }[];
  return rows.map((r) => r.f);
}

export function deletePhotos(filenames: string[]): void {
  for (const f of filenames) fs.rmSync(path.join(UPLOADS_DIR, path.basename(f)), { force: true });
}
