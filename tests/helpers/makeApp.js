import { createApp } from '../../server/app.js';
import { FakeSupabase } from './fakeSupabase.js';
import { createFakeModel } from './fakeModel.js';
import { makeSeed } from './seed.js';

export function makeApp(overrides = {}) {
  const supabase = new FakeSupabase(overrides.seed || makeSeed());
  const model = overrides.model || createFakeModel();
  const app = createApp({ supabase, config: { model } });
  return { app, supabase, model };
}
