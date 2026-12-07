import 'dotenv/config';
import { ensureSeeded } from './seed-data.ts';

async function main() {
  await ensureSeeded();
  console.log('Seed completed successfully.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
