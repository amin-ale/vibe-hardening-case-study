import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseMigrations, lintPolicies } from '../server/lib/rlsPolicy.js';

const migrationsDir = fileURLToPath(new URL('../supabase/migrations/', import.meta.url));
const files = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort();

const parsed = parseMigrations(files.map((name) => readFileSync(migrationsDir + name, 'utf8')));
const problems = lintPolicies(parsed);

if (problems.length > 0) {
  for (const problem of problems) {
    const where = problem.policy ? `${problem.table} "${problem.policy}"` : problem.table;
    console.error(`FAIL  ${where}: ${problem.issue}`);
  }
  console.error(`policy-lint: ${problems.length} problem(s) across ${parsed.tables.size} tables`);
  process.exit(1);
}

console.log(
  `policy-lint: ${parsed.tables.size} tables, every table has RLS enabled with at least one policy and no permissive predicate`
);
