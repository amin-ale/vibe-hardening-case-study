import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => readFileSync(root + rel, 'utf8');

const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

const isGitCheckout = (() => {
  try {
    return git(['rev-parse', '--is-inside-work-tree']).trim() === 'true';
  } catch {
    return false;
  }
})();

describe('secret hygiene', () => {
  // What matters is whether .env is TRACKED, not whether it exists on disk: the quickstart tells
  // you to `cp .env.example .env`, and a local .env is the correct state for a developer.
  it.skipIf(!isGitCheckout)('does not track a .env file in version control', () => {
    expect(git(['ls-files', '--', '.env', '**/.env']).trim()).toBe('');
  });

  it('ignores .env in version control', () => {
    expect(read('.gitignore')).toMatch(/^\.env$/m);
  });

  it('provides a placeholder .env.example with no real secrets', () => {
    const example = read('.env.example');
    expect(example).toMatch(/VITE_SUPABASE_ANON_KEY=/);
    expect(example).not.toMatch(/eyJ[A-Za-z0-9._-]{20,}/);
    expect(example).not.toMatch(/sk-ant-[A-Za-z0-9]{20,}/);
  });

  it('keeps the service-role key out of the browser bundle', () => {
    const example = read('.env.example');
    expect(example).not.toContain('VITE_SUPABASE_SERVICE_ROLE_KEY');
    const client = read('client/src/lib/supabaseClient.js');
    expect(client).toContain('VITE_SUPABASE_ANON_KEY');
    expect(client).not.toMatch(/service.?role/i);
  });

  it('does not use a wildcard CORS origin', () => {
    const app = read('server/app.js');
    expect(app).not.toContain("Access-Control-Allow-Origin', '*'");
  });
});
