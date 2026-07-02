# ContextBridge

> Give your AI coding assistant persistent memory across conversations

ContextBridge is an MCP server that captures git history and GitHub context, making it searchable so AI assistants understand your project's evolution — without you re-explaining everything.

## The Problem

Every new conversation with an AI coding assistant starts from scratch:

- Why did you choose PostgreSQL over MongoDB?
- What issue led to that refactor?
- Who built feature X and why?
- What decisions shaped the architecture?

You spend the first 20 minutes of every session re-explaining context. ContextBridge fixes that.

## The Solution

ContextBridge indexes:

- Git commits (author, date, message, diffs)
- GitHub pull requests and issues
- Architectural decisions (auto-extracted or manually recorded)

Then serves it back via semantic search — so your AI can ask "why did we use SQLite here?" and get the answer.

## Quick Start

```bash
# Clone and build
git clone https://github.com/SohamPBhagat/context-bridge.git
cd context-bridge
npm install
npm run build

# Register a repo
# Then in Claude Code/Cursor:
await register_repo({ path: "/path/to/your/project" })

# Index it
await index_repo({ path: "/path/to/your/project" })

# Search!
await search_context({ query: "why did we choose SQLite", repo: "/path/to/your/project" })
```

## Features

| Tool | What it does |
|------|--------------|
| `register_repo` | Tell ContextBridge about a git repository |
| `index_repo` | Index commits, PRs, issues, extract decisions |
| `search_context` | Semantic search across all indexed context |
| `record_decision` | Manually log an architectural decision |
| `list_recent` | Get recently indexed items |

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Your AI Tool                                 │
│              (Claude Code, Cursor, Windsurf, etc.)              │
└─────────────────────────────┬───────────────────────────────────┘
                              │ MCP Protocol (stdio)
┌─────────────────────────────▼───────────────────────────────────┐
│                     ContextBridge MCP Server                     │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │              MCP Protocol Handler (index.ts)             │    │
│  └─────────────────────────┬───────────────────────────────┘    │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────┐    │
│  │                  5 MCP Tools                             │    │
│  │  register_repo │ index_repo │ search_context            │    │
│  │  record_decision │ list_recent                          │    │
│  └─────────────────────────┬───────────────────────────────┘    │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────┐    │
│  │                    Engine Layer                          │    │
│  │  chunk.ts    │  decisions.ts  │  search.ts              │    │
│  └─────────────────────────┬───────────────────────────────┘    │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────┐    │
│  │                 Collectors Layer                         │    │
│  │  git.ts (simple-git)  │  github.ts (Octokit)            │    │
│  └─────────────────────────┬───────────────────────────────┘    │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────┐    │
│  │               Embeddings Layer                           │    │
│  │  LocalHashEmbedder  │  OpenAIEmbedder (text-embedding-3) │    │
│  └─────────────────────────┬───────────────────────────────┘    │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────┐    │
│  │                    SQLite Database                       │    │
│  │  repos table  │  items table (with embeddings)          │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

```
User indexes repo
  → git commits collected via simple-git
  → GitHub PRs/issues collected via Octokit (if token set)
  → text chunked into ~600 word pieces
  → each chunk embedded (LocalHash or OpenAI)
  → stored in SQLite with metadata

User searches context
  → query embedded
  → cosine similarity against all items in SQLite
  → ranked by semantic (85%) + recency (15%)
  → top results returned to AI
```

## Prerequisites

- **Node.js 20+**
- **Git** (for git history collection)
- Optional: **OpenAI API Key** (for better semantic embeddings)
- Optional: **GitHub Token** (for GitHub PR/issue collection)

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/SohamPBhagat/context-bridge.git
cd context-bridge
```

### 2. Install dependencies and build

```bash
npm install
npm run build
```

### 3. Create the data directory

```bash
mkdir -p ~/.contextbridge
```

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `CONTEXTBRIDGE_HOME` | `~/.contextbridge` | Data directory |
| `CONTEXTBRIDGE_DB_PATH` | `$CONTEXTBRIDGE_HOME/context.db` | SQLite database path |
| `OPENAI_API_KEY` | - | OpenAI API key (better embeddings) |
| `GITHUB_TOKEN` | - | GitHub personal access token |

Create a `.env` file or export variables:

```bash
export OPENAI_API_KEY="sk-..."
export GITHUB_TOKEN="ghp_..."
```

## MCP Client Setup

### Claude Code

Add to your Claude Code settings (`~/.claude/settings.json` or project `.claude/settings.json`):

```json
{
  "mcpServers": {
    "context-bridge": {
      "command": "node",
      "args": ["/absolute/path/to/context-bridge/dist/index.js"],
      "env": {
        "CONTEXTBRIDGE_HOME": "/path/to/.contextbridge",
        "OPENAI_API_KEY": "sk-...",
        "GITHUB_TOKEN": "ghp_..."
      }
    }
  }
}
```

Then run `/mcp reload` to load the server.

### Claude Desktop

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`  
**Windows**: `%APPDATA%/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "context-bridge": {
      "command": "node",
      "args": ["/absolute/path/to/context-bridge/dist/index.js"],
      "env": {
        "CONTEXTBRIDGE_HOME": "/path/to/.contextbridge",
        "OPENAI_API_KEY": "sk-...",
        "GITHUB_TOKEN": "ghp_..."
      }
    }
  }
}
```

### Cursor

1. Open Cursor Settings (Cmd/Ctrl + ,)
2. Navigate to **MCP Servers**
3. Click **Add New MCP Server**
4. Configure:
   - **Name**: `context-bridge`
   - **Command**: `node /absolute/path/to/context-bridge/dist/index.js`
   - **Environment Variables**: Add `OPENAI_API_KEY`, `GITHUB_TOKEN`, `CONTEXTBRIDGE_HOME` as needed

## Usage

### Register and index a repository

```javascript
// Register the repository
await register_repo({ path: "/path/to/your/project" })

// Index commits and GitHub data
await index_repo({
  path: "/path/to/your/project",
  owner: "your-github-username",
  repo: "your-repo-name",
  since: "2024-01-01"  // optional: only index commits since this date
})
```

### Search for context

```javascript
// Find relevant commits and decisions
const results = await search_context({
  query: "why did we choose PostgreSQL over MongoDB",
  repo: "/path/to/your/project",
  limit: 5
})
```

### Record a decision manually

```javascript
await record_decision({
  repo: "/path/to/your/project",
  title: "Use SQLite for local caching",
  body: "Chose SQLite over Redis for simplicity and zero-dependency deployment. Performance is sufficient for our read-heavy workload.",
  author: "soham",
  url: "https://github.com/owner/repo/discussions/42"
})
```

### List recent items

```javascript
const recent = await list_recent({
  repo: "/path/to/your/project",
  limit: 20
})
```

## Decision Extraction

ContextBridge automatically extracts architectural decisions from commit messages using these patterns:

- `DECISION:` prefix — explicit decision markers
- `WHY:` prefix — decision rationale
- `ADR-N:` references — Architecture Decision Record numbers
- Conventional commits: `feat:`, `fix:`, `refactor:`, `perf:`, `BREAKING CHANGE:`

Example commits that get flagged:

```
feat(auth): add JWT authentication
DECISION: Use JWT over sessions for stateless auth
WHY: JWT allows horizontal scaling without session store

fix(api): correct rate limiting logic
perf(db): add index on user_id column

refactor(core): extract decision engine
ADR-001: Use semantic search over keyword search
```

## Embeddings

### LocalHashEmbedder (default)

- No API key required
- Bag-of-words approach with 256-dimensional vectors
- Fast and deterministic
- Good for quick prototyping

### OpenAIEmbedder

- Uses `text-embedding-3-small`
- Much better semantic understanding
- Set `OPENAI_API_KEY` to enable

```bash
export OPENAI_API_KEY="sk-..."
```

## Search Algorithm

Results are ranked using a blend of:

- **85% semantic similarity** — cosine similarity between query and stored embeddings
- **15% recency boost** — exponential decay over 30 days, so recent items rank higher when relevance is equal

## Development

```bash
# Run in development mode (auto-reload)
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Project Structure

```
context-bridge/
├── src/
│   ├── index.ts          # MCP server entry point
│   ├── config.ts         # Environment configuration
│   ├── db.ts             # SQLite database operations
│   ├── embeddings.ts     # Embedding implementations
│   ├── tools.ts          # MCP tool definitions
│   ├── collectors/
│   │   ├── git.ts        # Git commit collection
│   │   └── github.ts     # GitHub PR/issue collection
│   └── engine/
│       ├── chunk.ts      # Text chunking
│       ├── decisions.ts  # Decision extraction
│       └── search.ts     # Semantic search
├── test/
│   ├── db.test.ts        # Database tests
│   ├── decisions.test.ts # Decision extraction tests
│   └── search.test.ts    # Search ranking tests
├── package.json
├── tsconfig.json
├── .gitignore
└── LICENSE
```

## Roadmap

- [ ] Webhook integration for real-time index updates
- [ ] Multiple embedding providers (Anthropic, local models)
- [ ] Git branch-aware indexing
- [ ] Decision relationship tracking (supersedes, relates to)
- [ ] Export to MADR format
- [ ] VS Code extension
- [ ] Collaborative decision review workflow

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes with conventional commits
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please ensure tests pass before submitting:

```bash
npm test
npm run build
```

## License

MIT License — see [LICENSE](LICENSE) for details.

## Author

**Soham Bhagat** — [@SohamPBhagat](https://github.com/SohamPBhagat)