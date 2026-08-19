import express from 'express';
import { categorize } from './lib/categorizer.js';
import { makeAuthMiddleware } from './lib/auth.js';
import { makeRateLimiter } from './lib/rateLimit.js';
import { makeLogger } from './lib/logger.js';
import { isOwnedStoragePath, ownedStoragePrefix } from './lib/storagePath.js';
import { unwrap, unwrapRequired } from './lib/supabaseResult.js';
import {
  validate,
  createExpenseSchema,
  updateExpenseSchema,
  createReceiptSchema,
  categorizeSchema
} from './lib/validation.js';

const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:5173'];

export function createApp({ supabase, config = {} } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const allowedOrigins = config.allowedOrigins || DEFAULT_ALLOWED_ORIGINS;
  app.use((req, res, next) => {
    const origin = req.header('origin');
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.use(makeLogger({ sink: config.logSink }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.use('/api', makeAuthMiddleware({ jwtSecret: config.jwtSecret, audience: config.jwtAudience }));

  const categorizeLimiter = makeRateLimiter(config.rateLimit || { windowMs: 60_000, max: 20 });

  // maybeSingle, not single: with single() supabase-js reports "no rows" as an ERROR, so a
  // legitimate 404 would arrive here as a database failure once errors are honoured.
  const findOwnedExpense = async (id, userId) => {
    const result = await supabase
      .from('expenses')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();
    return unwrap('expenses.select', result) || null;
  };

  app.get('/api/expenses', async (req, res, next) => {
    try {
      const result = await supabase
        .from('expenses')
        .select('*')
        .eq('user_id', req.userId)
        .order('spent_on', { ascending: false });
      res.json(unwrap('expenses.select', result) || []);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/expenses/:id', async (req, res, next) => {
    try {
      const expense = await findOwnedExpense(req.params.id, req.userId);
      if (!expense) return res.status(404).json({ error: 'not found' });
      res.json(expense);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/expenses', async (req, res, next) => {
    const parsed = validate(createExpenseSchema, req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'validation failed', issues: parsed.issues });
    try {
      const created = await supabase
        .from('expenses')
        .insert({ ...parsed.value, user_id: req.userId, status: 'active' })
        .select()
        .single();
      res.status(201).json(unwrapRequired('expenses.insert', created));
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/expenses/:id', async (req, res, next) => {
    const parsed = validate(updateExpenseSchema, req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'validation failed', issues: parsed.issues });
    try {
      const expense = await findOwnedExpense(req.params.id, req.userId);
      if (!expense) return res.status(404).json({ error: 'not found' });
      const updated = await supabase
        .from('expenses')
        .update(parsed.value)
        .eq('id', req.params.id)
        .eq('user_id', req.userId)
        .select()
        .single();
      res.json(unwrapRequired('expenses.update', updated));
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/expenses/:id', async (req, res, next) => {
    try {
      const expense = await findOwnedExpense(req.params.id, req.userId);
      if (!expense) return res.status(404).json({ error: 'not found' });
      unwrap(
        'expenses.delete',
        await supabase.from('expenses').delete().eq('id', req.params.id).eq('user_id', req.userId)
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/receipts', async (req, res, next) => {
    const parsed = validate(createReceiptSchema, req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'validation failed', issues: parsed.issues });
    try {
      const expense = await findOwnedExpense(parsed.value.expense_id, req.userId);
      if (!expense) return res.status(404).json({ error: 'not found' });
      if (!isOwnedStoragePath(parsed.value.storage_path, req.userId)) {
        return res.status(400).json({
          error: 'validation failed',
          issues: [{ path: 'storage_path', message: `must start with ${ownedStoragePrefix(req.userId)}` }]
        });
      }
      const created = await supabase
        .from('receipts')
        .insert({ ...parsed.value, user_id: req.userId })
        .select()
        .single();
      res.status(201).json(unwrapRequired('receipts.insert', created));
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/receipts/:id/signed-url', async (req, res, next) => {
    try {
      const receipt = unwrap(
        'receipts.select',
        await supabase.from('receipts').select('*').eq('id', req.params.id).eq('user_id', req.userId).maybeSingle()
      );
      if (!receipt) return res.status(404).json({ error: 'not found' });
      // Re-check the object key, not just the row: a row stored before this check existed
      // could still point at another tenant's object, and the service-role client would sign it.
      if (!isOwnedStoragePath(receipt.storage_path, req.userId)) {
        return res.status(404).json({ error: 'not found' });
      }
      const signed = unwrapRequired(
        'storage.createSignedUrl',
        await supabase.storage.from('receipts').createSignedUrl(receipt.storage_path, 3600)
      );
      res.json({ url: signed.signedUrl });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/expenses/:id/categorize', categorizeLimiter, async (req, res, next) => {
    const parsed = validate(categorizeSchema, req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'validation failed', issues: parsed.issues });
    try {
      const expense = await findOwnedExpense(req.params.id, req.userId);
      if (!expense) return res.status(404).json({ error: 'not found' });
      const { category } = await categorize({
        vendor: expense.vendor,
        description: expense.description,
        model: config.model
      });
      const updated = await supabase
        .from('expenses')
        .update({ category })
        .eq('id', req.params.id)
        .eq('user_id', req.userId)
        .select()
        .single();
      res.json({ category, expense: unwrapRequired('expenses.update', updated) });
    } catch (err) {
      next(err);
    }
  });

  app.use((err, req, res, next) => {
    if (config.logSink) {
      config.logSink(JSON.stringify({ level: 'error', requestId: req.requestId, message: err.message }));
    }
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
