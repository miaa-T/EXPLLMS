import { getFS } from './fsUtils';
const DIR = '/repo';

// Recursively delete all files and folders in /repo
export async function cleanRepoDir() {
  const fs = await getFS();
  async function rmrf(path: string) {
    try {
      const stat = await fs.promises.stat(path);
      if (stat.isDirectory()) {
        const entries = await fs.promises.readdir(path);
        for (const entry of entries) {
          await rmrf(path + '/' + entry);
        }
        if (path !== DIR) await fs.promises.rmdir(path);
      } else {
        await fs.promises.unlink(path);
      }
    } catch (e) {}
  }
  await rmrf(DIR);
}
