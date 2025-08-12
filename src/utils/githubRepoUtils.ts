import { Octokit } from '@octokit/rest';

// Utility to check for and create a repo if it doesn't exist
export async function ensureRepoExists({ token, repo, owner, isPrivate = true }: { token: string, repo: string, owner: string, isPrivate?: boolean }) {
  const octokit = new Octokit({ auth: token });
  try {
    // Check if repo exists
    await octokit.repos.get({ owner, repo });
    return { exists: true };
  } catch (err: any) {
    if (err.status === 404) {
      // Create repo
      const response = await octokit.repos.createForAuthenticatedUser({
        name: repo,
        private: isPrivate,
      });
      // Add an empty README.md to ensure the repo is not empty
      await octokit.repos.createOrUpdateFileContents({
        owner,
        repo,
        path: "README.md",
        message: "chore: add empty README to initialize repo",
        content: typeof btoa !== 'undefined' ? btoa("") : "", // Use btoa for browsers
      });
      return { exists: false, created: true, repo: response.data };
    } else {
      throw err;
    }
  }
}
