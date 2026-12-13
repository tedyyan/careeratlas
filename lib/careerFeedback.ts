import "server-only";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import path from "node:path";

const db = new Database(path.join(process.cwd(), "data", "careeratlas.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS career_reactions (
    career_slug TEXT NOT NULL REFERENCES careers(slug) ON DELETE CASCADE,
    visitor_id TEXT NOT NULL,
    reaction TEXT NOT NULL CHECK (reaction IN ('like', 'dislike')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (career_slug, visitor_id)
  );
  CREATE TABLE IF NOT EXISTS career_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_slug TEXT NOT NULL REFERENCES careers(slug) ON DELETE CASCADE,
    visitor_id TEXT NOT NULL,
    body TEXT NOT NULL,
    source_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS career_comments_slug_created ON career_comments(career_slug, created_at DESC);
  CREATE INDEX IF NOT EXISTS career_comments_source_created ON career_comments(source_hash, created_at DESC);
`);

export type Reaction = "like" | "dislike";
export function validVisitorId(value: string) { return /^[a-f0-9-]{36}$/.test(value); }
export function sourceHash(source: string) {
  return crypto.createHash("sha256").update(`${process.env.FEEDBACK_HASH_SALT || "careeratlas-feedback"}:${source}`).digest("hex");
}
export function getFeedback(careerSlug: string, visitorId?: string) {
  const counts = db.prepare(`SELECT SUM(reaction = 'like') likes, SUM(reaction = 'dislike') dislikes FROM career_reactions WHERE career_slug = ?`).get(careerSlug) as { likes: number | null; dislikes: number | null };
  const comments = db.prepare(`SELECT id, body, created_at AS createdAt FROM career_comments WHERE career_slug = ? ORDER BY created_at DESC, id DESC LIMIT 50`).all(careerSlug);
  const mine = visitorId && validVisitorId(visitorId) ? db.prepare("SELECT reaction FROM career_reactions WHERE career_slug = ? AND visitor_id = ?").get(careerSlug, visitorId) as { reaction: Reaction } | undefined : undefined;
  return { likes: counts.likes ?? 0, dislikes: counts.dislikes ?? 0, reaction: mine?.reaction ?? null, comments };
}
export function setReaction(careerSlug: string, visitorId: string, reaction: Reaction | null) {
  if (reaction === null) db.prepare("DELETE FROM career_reactions WHERE career_slug = ? AND visitor_id = ?").run(careerSlug, visitorId);
  else db.prepare(`INSERT INTO career_reactions (career_slug, visitor_id, reaction) VALUES (?, ?, ?) ON CONFLICT(career_slug, visitor_id) DO UPDATE SET reaction = excluded.reaction, updated_at = CURRENT_TIMESTAMP`).run(careerSlug, visitorId, reaction);
}
export function addComment(careerSlug: string, visitorId: string, body: string, hash: string) {
  const recent = db.prepare(`SELECT COUNT(*) count FROM career_comments WHERE source_hash = ? AND created_at > datetime('now', '-10 minutes')`).get(hash) as { count: number };
  if (recent.count >= 3) throw new Error("RATE_LIMIT");
  db.prepare("INSERT INTO career_comments (career_slug, visitor_id, body, source_hash) VALUES (?, ?, ?, ?)").run(careerSlug, visitorId, body, hash);
}
