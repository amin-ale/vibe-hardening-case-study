import { createClient } from '@supabase/supabase-js';
import { createApp } from './app.js';
import { makeAnthropicModel } from './lib/anthropicProvider.js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const model = makeAnthropicModel({ apiKey: process.env.ANTHROPIC_API_KEY });

const app = createApp({ supabase, config: { model } });

const port = process.env.PORT || 8787;
app.listen(port, () => {
  console.log(`Receiptly API listening on ${port}`);
});
