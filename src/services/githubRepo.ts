// Permanent storage: every admin change is one commit to the GitHub repository
// (via the Git Data API, so big 3D files and the catalog land together atomically).
// GitHub Pages redeploys the site after each commit.
import { REPO, REPO_LABEL } from '../config';
import { blobToBase64 } from './blobStore';

const API = 'https://api.github.com';
const repoApi = `${API}/repos/${REPO.owner}/${REPO.repo}`;

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function gh(
  token: string,
  url: string,
  init: RequestInit = {},
  accept = 'application/vnd.github+json'
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new GitHubError(0, 'Could not reach GitHub. Check your internet connection and try again.');
  }
  return res;
}

async function ghJson<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await gh(token, url, init);
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}

async function toError(res: Response): Promise<GitHubError> {
  let detail = '';
  try {
    const body = (await res.json()) as { message?: string };
    detail = body.message || '';
  } catch {
    /* ignore */
  }
  if (res.status === 401) {
    return new GitHubError(401, 'The GitHub token is invalid or has expired. Create a new one and sign in again.');
  }
  if (res.status === 403 || res.status === 404) {
    return new GitHubError(
      res.status,
      `The GitHub token can't write to ${REPO_LABEL}. Make sure it was given access to this repository with "Contents: Read and write".${detail ? ` (${detail})` : ''}`
    );
  }
  return new GitHubError(res.status, `GitHub error ${res.status}${detail ? `: ${detail}` : ''}`);
}

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/** Confirms the token can see the repository and its account has write access. */
export async function verifyToken(token: string): Promise<void> {
  const repo = await ghJson<{ permissions?: { push?: boolean } }>(token, repoApi);
  if (repo.permissions && repo.permissions.push === false) {
    throw new GitHubError(403, `This GitHub account doesn't have write access to ${REPO_LABEL}.`);
  }
}

/** Reads a text file from the repository (latest commit on the branch, or a given ref). Null if missing. */
export async function readRepoText(token: string, path: string, ref: string = REPO.branch): Promise<string | null> {
  const res = await gh(
    token,
    `${repoApi}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
    {},
    'application/vnd.github.raw+json'
  );
  if (res.status === 404) return null;
  if (!res.ok) throw await toError(res);
  return res.text();
}

interface FileChange {
  path: string;
  content: Blob | string;
}

export interface CommitContext {
  /** Reads a text file as of the commit being built on. */
  read: (path: string) => Promise<string | null>;
}

export interface CommitPlan {
  message: string;
  /** Binary/static files, uploaded once even if the commit has to be retried. */
  files?: FileChange[];
  /**
   * Runs against the latest commit on every attempt (so concurrent edits by
   * another admin are never overwritten). Return text files to write and paths to delete.
   */
  prepare?: (ctx: CommitContext) => Promise<{ files?: { path: string; content: string }[]; deletes?: string[] }>;
  onProgress?: (message: string) => void;
}

async function createBlob(token: string, content: Blob | string): Promise<string> {
  const body =
    typeof content === 'string'
      ? { content, encoding: 'utf-8' }
      : { content: await blobToBase64(content), encoding: 'base64' };
  const res = await ghJson<{ sha: string }>(token, `${repoApi}/git/blobs`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return res.sha;
}

/** Commits files/deletions to the branch as one commit. Returns the new commit SHA. */
export async function commitToRepo(token: string, plan: CommitPlan): Promise<string> {
  const progress = plan.onProgress || (() => {});

  const staticBlobs: { path: string; sha: string }[] = [];
  for (const [i, file] of (plan.files || []).entries()) {
    const size = typeof file.content === 'string' ? '' : ` (${(file.content.size / 1048576).toFixed(1)} MB)`;
    progress(`Uploading file ${i + 1} of ${plan.files!.length}${size}…`);
    staticBlobs.push({ path: file.path, sha: await createBlob(token, file.content) });
  }

  for (let attempt = 1; ; attempt++) {
    progress('Saving to the repository…');
    const ref = await ghJson<{ object: { sha: string } }>(
      token,
      `${repoApi}/git/ref/heads/${encodeURIComponent(REPO.branch)}`
    );
    const headSha = ref.object.sha;
    const head = await ghJson<{ tree: { sha: string } }>(token, `${repoApi}/git/commits/${headSha}`);

    const prepared = plan.prepare ? await plan.prepare({ read: (p) => readRepoText(token, p, headSha) }) : {};

    let existing = new Set<string>();
    if (prepared.deletes?.length) {
      const tree = await ghJson<{ tree: { path: string; type: string }[] }>(
        token,
        `${repoApi}/git/trees/${head.tree.sha}?recursive=1`
      );
      existing = new Set(tree.tree.filter((t) => t.type === 'blob').map((t) => t.path));
    }

    const entries: { path: string; mode: string; type: string; sha: string | null }[] = [];
    for (const b of staticBlobs) entries.push({ path: b.path, mode: '100644', type: 'blob', sha: b.sha });
    for (const f of prepared.files || []) {
      entries.push({ path: f.path, mode: '100644', type: 'blob', sha: await createBlob(token, f.content) });
    }
    for (const d of prepared.deletes || []) {
      if (existing.has(d)) entries.push({ path: d, mode: '100644', type: 'blob', sha: null });
    }

    const tree = await ghJson<{ sha: string }>(token, `${repoApi}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: head.tree.sha, tree: entries }),
    });
    const commit = await ghJson<{ sha: string }>(token, `${repoApi}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message: plan.message, tree: tree.sha, parents: [headSha] }),
    });

    const update = await gh(token, `${repoApi}/git/refs/heads/${encodeURIComponent(REPO.branch)}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha, force: false }),
    });
    if (update.ok) {
      progress('Saved.');
      return commit.sha;
    }
    // 422 = someone else committed in between; rebuild on top of their change.
    if (update.status === 422 && attempt < 4) continue;
    throw await toError(update);
  }
}

export interface DeployStatus {
  state: 'deploying' | 'live' | 'failed';
  url: string;
  startedAt: string;
}

/** Latest GitHub Pages deploy run. Null if unavailable (e.g. the token lacks "Actions: Read"). */
export async function getDeployStatus(token: string): Promise<DeployStatus | null> {
  try {
    const res = await gh(token, `${repoApi}/actions/runs?branch=${encodeURIComponent(REPO.branch)}&per_page=1`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      workflow_runs?: { status: string; conclusion: string | null; html_url: string; created_at: string }[];
    };
    const run = json.workflow_runs?.[0];
    if (!run) return null;
    const state =
      run.status !== 'completed' ? 'deploying' : run.conclusion === 'success' ? 'live' : 'failed';
    return { state, url: run.html_url, startedAt: run.created_at };
  } catch {
    return null;
  }
}
