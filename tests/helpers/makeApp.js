import { createApp } from '../../server/app.js';
import { FakeSupabase } from './fakeSupabase.js';
import { createFakeModel } from './fakeModel.js';
import { makeSeed } from './seed.js';
import { JWT_SECRET } from './auth.js';

export function makeApp(overrides = {}) {
  const supabase = new FakeSupabase(overrides.seed || makeSeed());
  const model = overrides.model || createFakeModel();
  const logs = [];
  const app = createApp({
    supabase,
    config: {
      model,
      jwtSecret: JWT_SECRET,
      allowedOrigins: ['http://localhost:5173'],
      rateLimit: overrides.rateLimit || { windowMs: 60_000, max: 20 },
      logSink: (line) => logs.push(line)
    }
  });
  return { app, supabase, model, logs };
}
