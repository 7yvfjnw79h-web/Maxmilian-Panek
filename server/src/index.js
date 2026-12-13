import { createApp } from './app.js';
import { migrate } from './db/migrate.js';
import { config } from './config.js';
import { startScheduler } from './lib/scheduler.js';
import fs from 'node:fs';

await migrate();
fs.mkdirSync(config.storageDir, { recursive: true, mode: 0o700 });
startScheduler();
createApp().listen(config.port, () => {
  console.log(`PetPocket API listening on http://localhost:${config.port}`);
});
