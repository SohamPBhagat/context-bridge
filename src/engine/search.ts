import { ContextItem } from '../db.js';

export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function rank(
  queryVec: number[],
  items: ContextItem[],
  k: number
): ContextItem[] {
  const SIMILARITY_WEIGHT = 0.85;
  const RECENCY_WEIGHT = 0.15;

  const now = Date.now();
  const maxAge = 365 * 24 * 60 * 60 * 1000;

  const scored = items.map((item) => {
    const similarity = item.embedding ? cosine(queryVec, item.embedding) : 0;
    const age = now - new Date(item.createdAt).getTime();
    const recencyScore = Math.max(0, 1 - age / maxAge);
    const score = SIMILARITY_WEIGHT * similarity + RECENCY_WEIGHT * recencyScore;
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map((s) => s.item);
}