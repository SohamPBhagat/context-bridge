import { homedir } from 'os';
import { join } from 'path';
import { mkdirSync } from 'fs';

export interface Config {
  homeDir: string;
  dbPath: string;
  openaiApiKey: string | undefined;
  githubToken: string | undefined;
  embeddingModel: string;
  embeddingDim: number;
}

function resolveHomeDir(): string {
  return process.env.CONTEXTBRIDGE_HOME ?? join(homedir(), '.contextbridge');
}

export function ensureHome(): void {
  const home = resolveHomeDir();
  mkdirSync(home, { recursive: true });
}

export const config: Config = {
  homeDir: resolveHomeDir(),
  dbPath: process.env.CONTEXTBRIDGE_DB_PATH ?? join(resolveHomeDir(), 'context.db'),
  openaiApiKey: process.env.OPENAI_API_KEY,
  githubToken: process.env.GITHUB_TOKEN,
  embeddingModel: 'text-embedding-3-small',
  embeddingDim: 256,
};