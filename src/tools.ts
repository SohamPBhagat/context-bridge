import { z } from 'zod';
import { registerRepo, upsertItem, allItems, recentItems } from './db.js';
import { makeEmbedder } from './embeddings.js';
import { collectGitCommits } from './collectors/git.js';
import { collectGitHub } from './collectors/github.js';
import { extractDecisions } from './engine/decisions.js';
import { rank } from './engine/search.js';
import { config } from './config.js';

export function listTools() {
  return [
    {
      name: 'register_repo',
      description: 'Register a local git repository for context tracking',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Absolute path to the repository' },
        },
        required: ['path'],
      },
    },
    {
      name: 'index_repo',
      description: 'Index a repository by collecting commits, GitHub issues/PRs, and decisions',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Local path to index' },
          owner: { type: 'string', description: 'GitHub owner (owner/repo)' },
          repo: { type: 'string', description: 'GitHub repo name' },
          since: { type: 'string', description: 'ISO date to index from' },
        },
        required: ['path'],
      },
    },
    {
      name: 'search_context',
      description: 'Search indexed context by semantic similarity',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query text' },
          repo: { type: 'string', description: 'Optional repo filter' },
          limit: { type: 'number', description: 'Max results (default 10)' },
        },
        required: ['query'],
      },
    },
    {
      name: 'record_decision',
      description: 'Record a decision in the context store',
      inputSchema: {
        type: 'object',
        properties: {
          repo: { type: 'string', description: 'Repository path' },
          title: { type: 'string', description: 'Decision title' },
          body: { type: 'string', description: 'Decision body with reasoning' },
          author: { type: 'string', description: 'Author of the decision' },
          url: { type: 'string', description: 'Optional URL' },
        },
        required: ['repo', 'title', 'body'],
      },
    },
    {
      name: 'list_recent',
      description: 'List recently indexed context items',
      inputSchema: {
        type: 'object',
        properties: {
          repo: { type: 'string', description: 'Optional repo filter' },
          limit: { type: 'number', description: 'Max items (default 50)' },
        },
      },
    },
  ];
}

async function embedItems(items: Array<{ id: string; title: string; body: string }>): Promise<Map<string, number[]>> {
  const embedder = makeEmbedder();
  const texts = items.map((item) => `${item.title} ${item.body}`);
  const vectors = await embedder.embed(texts);
  const map = new Map<string, number[]>();
  items.forEach((item, i) => {
    map.set(item.id, vectors[i]);
  });
  return map;
}

export async function handleToolCall(name: string, args: Record<string, unknown>) {
  switch (name) {
    case 'register_repo': {
      const { path } = z.object({ path: z.string() }).parse(args);
      registerRepo(path);
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, path }) }],
      };
    }

    case 'index_repo': {
      const { path, owner, repo, since } = z.object({
        path: z.string(),
        owner: z.string().optional(),
        repo: z.string().optional(),
        since: z.string().optional(),
      }).parse(args);

      const items = await collectGitCommits(path, since);
      registerRepo(path);

      if (owner && repo) {
        const ghItems = await collectGitHub(owner, repo);
        items.push(...ghItems);
      }

      const decisionsItems = items
        .flatMap((item) => extractDecisions(item.body).map((d) => ({
          ...item,
          id: `${item.id}-decision-${d.type}`,
          kind: 'decision' as const,
          title: d.title,
          body: d.reasoning,
        })))
        .filter((item) => item.title);

      const allItemsToIndex = decisionsItems.length > 0 ? decisionsItems : items;

      if (allItemsToIndex.length > 0) {
        const embedMap = await embedItems(allItemsToIndex);
        for (const item of allItemsToIndex) {
          upsertItem({
            ...item,
            embedding: embedMap.get(item.id) ?? null,
          });
        }
      }

      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, indexed: items.length, decisions: decisionsItems.length }) }],
      };
    }

    case 'search_context': {
      const { query, repo, limit = 10 } = z.object({
        query: z.string(),
        repo: z.string().optional(),
        limit: z.number().default(10),
      }).parse(args);

      const items = allItems(repo);
      const embedder = makeEmbedder();
      const [queryVec] = await embedder.embed([query]);

      const ranked = rank(queryVec, items.filter((i) => i.embedding), limit);

      return {
        content: [{ type: 'text', text: JSON.stringify(ranked) }],
      };
    }

    case 'record_decision': {
      const { repo, title, body, author = 'unknown', url = '' } = z.object({
        repo: z.string(),
        title: z.string(),
        body: z.string(),
        author: z.string().default('unknown'),
        url: z.string().default(''),
      }).parse(args);

      const id = `decision-${Date.now()}`;
      const item = {
        id,
        repo,
        kind: 'decision' as const,
        sourceId: id,
        title,
        body,
        author,
        url,
        createdAt: new Date().toISOString(),
      };

      const embedMap = await embedItems([item]);
      upsertItem({
        ...item,
        embedding: embedMap.get(id) ?? null,
      });

      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, id }) }],
      };
    }

    case 'list_recent': {
      const { repo, limit = 50 } = z.object({
        repo: z.string().optional(),
        limit: z.number().default(50),
      }).parse(args);

      const items = recentItems(limit, repo);
      return {
        content: [{ type: 'text', text: JSON.stringify(items) }],
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}