/**
 * Optional, manual job-feed sync. Never run by `npm run build`, `npm test`, `npm run dev` or any page/API request.
 * Usage: npm run jobs:sync -- --input examples/jobs-feed.sample.json --dry-run   (see docs/job-sync.md)
 */
import { runJobSync } from "../src/lib/job-sync";

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  // --db must be applied before the database module opens a connection.
  const dbIndex = argv.indexOf("--db");
  if (dbIndex >= 0 && argv[dbIndex + 1]) process.env.SECONDMISSION_DB = argv[dbIndex + 1];

  return runJobSync(argv, {
    // Imported lazily so --dry-run, --help and usage errors never open (or create) a database.
    getDb: async () => (await import("../src/lib/db")).getDb(),
  });
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
