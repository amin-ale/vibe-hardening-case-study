import { createApp } from './app.js';
import { makeSupabaseAdmin } from './lib/supabaseServer.js';
import { makeAnthropicModel } from './lib/anthropicProvider.js';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_JWT_SECRET', 'ANTHROPIC_API_KEY'];
const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const supabase = makeSupabaseAdmin({
  url: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY
});

const model = makeAnthropicModel({ apiKey: process.env.ANTHROPIC_API_KEY });

const app = createApp({
  supabase,
  config: {
    model,
    jwtSecret: process.env.SUPABASE_JWT_SECRET,
    allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(','),
    rateLimit: { windowMs: 60_000, max: 20 }
  }
});

const port = process.env.PORT || 8787;
app.listen(port, () => {
  console.log(`Receiptly API listening on ${port}`);
});
