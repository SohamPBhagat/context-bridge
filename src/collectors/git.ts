import { simpleGit } from 'simple-git';
import type { ContextItem } from '../db.js';

export async function collectGitCommits(repoPath: string, since?: string): Promise<ContextItem[]> {
  try {
    const git = simpleGit(repoPath);
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      return [];
    }

    const logOptions: string[] = ['--all', '--stat'];
    if (since) {
      logOptions.push(`--since=${since}`);
    }
    const log = await git.log(logOptions);
    const items: ContextItem[] = [];

    for (const commit of log.all) {
      const diff = await git.diffSummary([commit.hash, `${commit.hash}^`]).catch(() => null);
      const diffStat = diff
        ? `${diff.files} files changed, +${diff.insertions} -${diff.deletions}`
        : '';

      items.push({
        id: `commit-${commit.hash}`,
        repo: repoPath,
        kind: 'commit',
        sourceId: commit.hash,
        title: commit.message.split('\n')[0],
        body: `${commit.message}\n\n${diffStat}`.trim(),
        author: commit.author_name,
        url: '',
        createdAt: commit.date,
        embedding: null,
      });
    }

    return items;
  } catch {
    return [];
  }
}