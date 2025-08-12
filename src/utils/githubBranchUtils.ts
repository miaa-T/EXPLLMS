import { Octokit } from '@octokit/rest';

// Create a branch for an agent if it doesn't exist
export async function ensureAgentBranch({ token, owner, repo, agentBranch, baseBranch = 'main' }: {
  token: string,
  owner: string,
  repo: string,
  agentBranch: string,
  baseBranch?: string
}) {
  const octokit = new Octokit({ auth: token });
  // Get base branch ref (SHA)
  const baseRef = await octokit.git.getRef({ owner, repo, ref: `heads/${baseBranch}` });
  const baseSha = baseRef.data.object.sha;
  // Try to get agent branch
  try {
    await octokit.git.getRef({ owner, repo, ref: `heads/${agentBranch}` });
    return { exists: true };
  } catch (err: any) {
    if (err.status === 404) {
      // Create branch from base
      await octokit.git.createRef({
        owner,
        repo,
        ref: `refs/heads/${agentBranch}`,
        sha: baseSha,
      });
      return { exists: false, created: true };
    } else {
      throw err;
    }
  }
}
