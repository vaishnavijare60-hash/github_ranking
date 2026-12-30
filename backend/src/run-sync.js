import { syncAll } from './sync.js';

try {
  console.log('Syncing MERITX leaderboard from GitHub...');
  const result = await syncAll({ force: true });
  console.log(
    `Done. Synced ${result.freshCount}/${result.totalRegistered} developers via ${result.dataModeLabel}.`,
  );
  if (result.rateLimit) {
    console.log(`GitHub rate limit remaining: ${result.rateLimit.remaining}/${result.rateLimit.limit}`);
  }
  console.log('\nCurrent MERITX Ranking:');
  for (const dev of result.developers) {
    console.log(
      `  #${dev.rank} ${dev.displayName.padEnd(11)} (@${dev.username.padEnd(14)}) | Score: ${String(dev.score).padStart(5)} | Commits: ${String(dev.metrics.commits).padStart(3)} | Active days: ${String(dev.metrics.activeDays).padStart(2)} | Repos: ${String(dev.metrics.repositoryContributions).padStart(2)} | Consistency: ${dev.metrics.consistency}%`,
    );
  }
  if (result.errors?.length) {
    console.warn('\nWarnings:', result.errors);
  }
} catch (err) {
  console.error('Sync failed:', err.message);
  process.exit(1);
}
