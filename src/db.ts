import Database from 'better-sqlite3';
import { config } from './config.js';

export interface ContextItem {
  id: string;
  repo: string;
  kind: 'commit' | 'issue' | 'pr' | 'decision';
  sourceId: string;
  title: string;
  body: string;
  author: string;
  url: string;
  createdAt: string;
  embedding: number[] | null;
}

let db: Database.Database | null = null;

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function openDb(): Database.Database {
  if (db) return db;
  db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS repos (
      path TEXT PRIMARY KEY,
      registered_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      repo TEXT NOT NULL,
      kind TEXT NOT NULL,
      source_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      author TEXT NOT NULL,
      url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      embedding TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_items_repo ON items(repo);
    CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at);
  `);
  return db;
}

export function registerRepo(repoPath: string): void {
  const database = openDb();
  const stmt = database.prepare(`
    INSERT INTO repos (path, registered_at)
    VALUES (?, ?)
    ON CONFLICT(path) DO UPDATE SET registered_at = excluded.registered_at
  `);
  stmt.run(repoPath, new Date().toISOString());
}

export function upsertItem(item: Omit<ContextItem, 'embedding'> & { embedding?: number[] | null }): void {
  const database = openDb();
  const stmt = database.prepare(`
    INSERT INTO items (id, repo, kind, source_id, title, body, author, url, created_at, embedding)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      kind = excluded.kind,
      source_id = excluded.source_id,
      title = excluded.title,
      body = excluded.body,
      author = excluded.author,
      url = excluded.url,
      created_at = excluded.created_at,
      embedding = COALESCE(excluded.embedding, items.embedding)
  `);
  stmt.run(
    item.id,
    item.repo,
    item.kind,
    item.sourceId,
    item.title,
    item.body,
    item.author,
    item.url,
    item.createdAt,
    item.embedding ? JSON.stringify(item.embedding) : null
  );
}

type DbRow = {
  id: string;
  repo: string;
  kind: string;
  source_id: string;
  title: string;
  body: string;
  author: string;
  url: string;
  created_at: string;
  embedding: string | null;
};

export function allItems(repo?: string): ContextItem[] {
  const database = openDb();
  const stmt = repo
    ? database.prepare('SELECT * FROM items WHERE repo = ? ORDER BY created_at DESC')
    : database.prepare('SELECT * FROM items ORDER BY created_at DESC');
  const rows = (repo ? stmt.all(repo) : stmt.all()) as DbRow[];
  return rows.map(rowToItem);
}

export function recentItems(limit = 50, repo?: string): ContextItem[] {
  const database = openDb();
  const stmt = repo
    ? database.prepare('SELECT * FROM items WHERE repo = ? ORDER BY created_at DESC LIMIT ?')
    : database.prepare('SELECT * FROM items ORDER BY created_at DESC LIMIT ?');
  const rows = (repo ? stmt.all(repo, limit) : stmt.all(limit)) as DbRow[];
  return rows.map(rowToItem);
}

function rowToItem(row: DbRow): ContextItem {
  return {
    id: row.id,
    repo: row.repo,
    kind: row.kind as ContextItem['kind'],
    sourceId: row.source_id,
    title: row.title,
    body: row.body,
    author: row.author,
    url: row.url,
    createdAt: row.created_at,
    embedding: row.embedding ? JSON.parse(row.embedding) : null,
  };
}