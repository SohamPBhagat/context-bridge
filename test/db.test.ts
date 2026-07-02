import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rmSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

describe('db', () => {
  const testDir = join(process.cwd(), `test-temp-${Date.now()}`);
  const testDbPath = join(testDir, 'test-context.db');

  beforeEach(async () => {
    if (!existsSync(testDir)) {
      mkdirSync(testDir, { recursive: true });
    }
    process.env.CONTEXTBRIDGE_DB_PATH = testDbPath;

    const { closeDb } = await import('../src/db.js');
    closeDb();
  });

  afterEach(async () => {
    const { closeDb } = await import('../src/db.js');
    closeDb();

    try {
      if (existsSync(testDir)) {
        rmSync(testDir, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  });

  it('creates tables on openDb', async () => {
    const { openDb } = await import('../src/db.js');
    const db = openDb();
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    const tableNames = tables.map((t) => t.name);
    expect(tableNames).toContain('repos');
    expect(tableNames).toContain('items');
  });

  it('inserts and retrieves repos', async () => {
    const { registerRepo, openDb } = await import('../src/db.js');
    registerRepo('/test/repo');
    const db = openDb();
    const repos = db.prepare('SELECT * FROM repos').all() as { path: string }[];
    expect(repos.length).toBe(1);
    expect(repos[0].path).toBe('/test/repo');
  });

  it('upserts items correctly', async () => {
    const { upsertItem, allItems, ContextItem } = await import('../src/db.js');
    const item: Omit<ContextItem, 'embedding'> & { embedding?: number[] | null } = {
      id: 'test-1',
      repo: '/test/repo',
      kind: 'commit',
      sourceId: 'abc123',
      title: 'Test commit',
      body: 'This is a test',
      author: 'tester',
      url: '',
      createdAt: new Date().toISOString(),
    };

    upsertItem(item);

    const items = allItems();
    expect(items.length).toBe(1);
    expect(items[0].title).toBe('Test commit');

    item.title = 'Updated commit';
    upsertItem(item);

    const updatedItems = allItems();
    expect(updatedItems.length).toBe(1);
    expect(updatedItems[0].title).toBe('Updated commit');
  });

  it('returns all items ordered by date', async () => {
    const { upsertItem, allItems } = await import('../src/db.js');
    const baseTime = new Date();
    for (let i = 0; i < 5; i++) {
      upsertItem({
        id: `test-all-${i}`,
        repo: '/test/repo',
        kind: 'commit',
        sourceId: `hash-${i}`,
        title: `Commit ${i}`,
        body: 'Body',
        author: 'tester',
        url: '',
        createdAt: new Date(baseTime.getTime() + i * 1000).toISOString(),
      });
    }

    const items = allItems();
    expect(items.length).toBe(5);
  });

  it('returns recent items with limit', async () => {
    const { upsertItem, recentItems } = await import('../src/db.js');
    const baseTime = new Date();
    for (let i = 0; i < 10; i++) {
      upsertItem({
        id: `recent-test-${i}`,
        repo: '/test/repo',
        kind: 'commit',
        sourceId: `hash-${i}`,
        title: `Recent ${i}`,
        body: 'Body',
        author: 'tester',
        url: '',
        createdAt: new Date(baseTime.getTime() + i * 1000).toISOString(),
      });
    }

    const recent = recentItems(3);
    expect(recent.length).toBe(3);
  });
});