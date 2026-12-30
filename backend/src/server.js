import app from './app.js';
import { CONFIG } from './config.js';

app.listen(CONFIG.port, '0.0.0.0', () => {
  console.log(`MERITX API listening on http://0.0.0.0:${CONFIG.port}`);
  console.log(`Data mode: ${CONFIG.githubToken ? 'GitHub GraphQL (token configured)' : 'GitHub Contribution Calendar + REST API'}`);
});
