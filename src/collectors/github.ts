import { Octokit } from 'octokit';
import { config } from '../config.js';
import { ContextItem } from '../db.js';

export async function collectGitHub(owner: string, repo: string): Promise<ContextItem[]> {
  if (!config.githubToken) {
    return [];
  }

  try {
    const octokit = new Octokit({ auth: config.githubToken });
    const items: ContextItem[] = [];

    const prs = await octokit.rest.pulls.list({ owner, repo, state: 'all', per_page: 50 });
    for (const pr of prs.data) {
      items.push({
        id: `pr-${pr.id}`,
        repo: `${owner}/${repo}`,
        kind: 'pr',
        sourceId: String(pr.id),
        title: pr.title,
        body: pr.body || '',
        author: pr.user?.login || 'unknown',
        url: pr.html_url,
        createdAt: pr.created_at,
        embedding: null,
      });
    }

    const issues = await octokit.rest.issues.listForRepo({
      owner,
      repo,
      state: 'all',
      per_page: 50,
    });

    for (const issue of issues.data) {
      if (issue.pull_request) continue;
      items.push({
        id: `issue-${issue.id}`,
        repo: `${owner}/${repo}`,
        kind: 'issue',
        sourceId: String(issue.id),
        title: issue.title,
        body: issue.body || '',
        author: issue.user?.login || 'unknown',
        url: issue.html_url,
        createdAt: issue.created_at,
        embedding: null,
      });
    }

    return items;
  } catch {
    return [];
  }
}