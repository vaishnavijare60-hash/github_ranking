import app from './app.js';
import { CONFIG } from './config.js';

app.listen(CONFIG.port, () => {
  console.log(`MERITX API listening on http://localhost:${CONFIG.port}`);
  console.log(`Data mode: ${CONFIG.githubToken ? 'GitHub GraphQL (token configured)' : 'GitHub Contribution Calendar + REST API'}`);
});
