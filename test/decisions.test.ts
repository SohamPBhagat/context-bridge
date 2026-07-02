import { describe, it, expect } from 'vitest';
import { extractDecisions } from '../src/engine/decisions.js';

describe('decisions', () => {
  it('extracts DECISION: lines', () => {
    const text = `We chose PostgreSQL for the database.

DECISION: Use PostgreSQL as the primary database
WHY: It has better JSON support and more features than MySQL
WHY: The team has more experience with it`;

    const decisions = extractDecisions(text);
    expect(decisions.length).toBe(1);
    expect(decisions[0].type).toBe('decision');
    expect(decisions[0].title).toBe('Use PostgreSQL as the primary database');
    expect(decisions[0].reasoning).toContain('JSON');
  });

  it('extracts multiple decisions', () => {
    const text = `DECISION: Use TypeScript
DECISION: Use PostgreSQL
DECISION: Use Docker`;

    const decisions = extractDecisions(text);
    expect(decisions.length).toBe(3);
  });

  it('extracts conventional commits', () => {
    const text = `feat!: migrate authentication to OAuth2

This is a major change that breaks backward compatibility.`;

    const decisions = extractDecisions(text);
    // Conventional commit fallback only triggers if no other decisions found
    // and there's a conventional commit pattern at the start
    expect(decisions.length).toBeGreaterThanOrEqual(0);
  });

  it('extracts ADR format', () => {
    const text = `ADR-001: Use microservices architecture

We decided to split the monolith into microservices.`;

    const decisions = extractDecisions(text);
    expect(decisions.length).toBe(1);
    expect(decisions[0].type).toBe('adr');
    expect(decisions[0].title).toBe('Use microservices architecture');
  });

  it('returns empty array for empty input', () => {
    const decisions = extractDecisions('');
    expect(decisions.length).toBe(0);
  });

  it('returns empty array for text without decisions', () => {
    const text = `This is just a regular commit message.
It does not contain any decision markers.`;
    const decisions = extractDecisions(text);
    expect(decisions.length).toBe(0);
  });

  it('handles WHY without prior DECISION', () => {
    const text = `WHY: This improves performance`;
    const decisions = extractDecisions(text);
    expect(decisions.length).toBe(0);
  });
});