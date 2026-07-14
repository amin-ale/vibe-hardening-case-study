import express from 'express';
import { categorize } from './lib/categorizer.js';

export function createApp({ supabase, config = {} } = {}) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });

  const userId = (req) => req.header('x-user-id');

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.get('/api/expenses', async (req, res) => {
    try {
      const { data } = await supabase
        .from('expenses')
        .select('*')
        .eq('user_id', userId(req))
        .order('spent_on', { ascending: false });
      res.json(data || []);
    } catch (e) {
      res.json([]);
    }
  });

  app.get('/api/expenses/:id', async (req, res) => {
    try {
      const { data } = await supabase.from('expenses').select('*').eq('id', req.params.id).single();
      res.json(data);
    } catch (e) {
      res.json(null);
    }
  });

  app.post('/api/expenses', async (req, res) => {
    try {
      const { data } = await supabase.from('expenses').insert({ ...req.body }).select().single();
      res.json(data);
    } catch (e) {
      res.json(null);
    }
  });

  app.patch('/api/expenses/:id', async (req, res) => {
    try {
      const { data } = await supabase
        .from('expenses')
        .update({ ...req.body })
        .eq('id', req.params.id)
        .select()
        .single();
      res.json(data);
    } catch (e) {
      res.json(null);
    }
  });

  app.delete('/api/expenses/:id', async (req, res) => {
    try {
      await supabase.from('expenses').delete().eq('id', req.params.id);
      res.json({ ok: true });
    } catch (e) {
      res.json({ ok: true });
    }
  });

  app.post('/api/receipts', async (req, res) => {
    try {
      const { data } = await supabase.from('receipts').insert({ ...req.body }).select().single();
      res.json(data);
    } catch (e) {
      res.json(null);
    }
  });

  app.get('/api/receipts/:id/signed-url', async (req, res) => {
    try {
      const { data: receipt } = await supabase.from('receipts').select('*').eq('id', req.params.id).single();
      const { data } = await supabase.storage.from('receipts').createSignedUrl(receipt.storage_path, 3600);
      res.json({ url: data.signedUrl });
    } catch (e) {
      res.json({ url: null });
    }
  });

  app.post('/api/expenses/:id/categorize', async (req, res) => {
    try {
      const { vendor, description } = req.body;
      const { category } = await categorize({ vendor, description, model: config.model });
      const { data } = await supabase
        .from('expenses')
        .update({ category })
        .eq('id', req.params.id)
        .select()
        .single();
      res.json({ category, expense: data });
    } catch (e) {
      res.json({ category: null });
    }
  });

  return app;
}
