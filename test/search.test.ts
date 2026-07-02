import { describe, it, expect } from 'vitest';
import { cosine, rank } from '../src/engine/search.js';
import { ContextItem } from '../src/db.js';

describe('search', () => {
  it('cosine of identical vectors equals 1', () => {
    const vec = [0.5, 0.5, 0.5, 0.5];
    const result = cosine(vec, vec);
    expect(result).toBeCloseTo(1, 4);
  });

  it('cosine of orthogonal vectors equals 0', () => {
    const a = [1, 0, 0];
    const b = [0, 1, 0];
    const result = cosine(a, b);
    expect(result).toBeCloseTo(0, 4);
  });

  it('cosine handles negative values', () => {
    const a = [1, -1, 0];
    const b = [1, 1, 0];
    const result = cosine(a, b);
    expect(result).toBeCloseTo(0, 4);
  });

  it('rank orders by semantic similarity', () => {
    const now = Date.now();
    const items: ContextItem[] = [
      {
        id: '1',
        repo: '/test',
        kind: 'commit',
        sourceId: 'h1',
        title: 'Python implementation',
        body: 'Python code',
        author: 'dev',
        url: '',
        createdAt: new Date(now - 86400000).toISOString(),
        embedding: [1, 0, 0, 0],
      },
      {
        id: '2',
        repo: '/test',
        kind: 'commit',
        sourceId: 'h2',
        title: 'Rust implementation',
        body: 'Rust code',
        author: 'dev',
        url: '',
        createdAt: new Date(now).toISOString(),
        embedding: [0, 1, 0, 0],
      },
      {
        id: '3',
        repo: '/test',
        kind: 'commit',
        sourceId: 'h3',
        title: 'Python tutorial',
        body: 'Learning Python',
        author: 'dev',
        url: '',
        createdAt: new Date(now - 172800000).toISOString(),
        embedding: [0.9, 0, 0.1, 0],
      },
    ];

    const queryVec = [1, 0, 0, 0];
    const ranked = rank(queryVec, items, 3);

    expect(ranked[0].id).toBe('1');
    expect(ranked[1].id).toBe('3');
    expect(ranked[2].id).toBe('2');
  });

  it('applies recency boost', () => {
    const now = Date.now();
    const items: ContextItem[] = [
      {
        id: 'old-similar',
        repo: '/test',
        kind: 'commit',
        sourceId: 'h1',
        title: 'Very similar',
        body: 'content',
        author: 'dev',
        url: '',
        createdAt: new Date(now - 30 * 86400000).toISOString(),
        embedding: [0.85, 0.15, 0, 0],
      },
      {
        id: 'new-different',
        repo: '/test',
        kind: 'commit',
        sourceId: 'h2',
        title: 'Different',
        body: 'content',
        author: 'dev',
        url: '',
        createdAt: new Date(now).toISOString(),
        embedding: [0.6, 0.4, 0, 0],
      },
    ];

    const queryVec = [1, 0, 0, 0];
    const ranked = rank(queryVec, items, 2);

    // Similarity dominates (85%), so old-similar ranks first
    expect(ranked[0].id).toBe('old-similar');
  });
});