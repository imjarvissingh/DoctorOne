import { createApp } from './app';
import { loadConfig } from './config';

async function main() {
  const config = loadConfig();
  const app = await createApp(config);
  await app.listen(config.port);
  console.log(`API listening on port ${config.port}`);
}

void main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
