import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));

export function migrationFiles() {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort();
}

export function readMigrations() {
  return migrationFiles().map((name) => readFileSync(dir + name, 'utf8'));
}

export function readMigration(name) {
  return readFileSync(dir + name, 'utf8');
}
