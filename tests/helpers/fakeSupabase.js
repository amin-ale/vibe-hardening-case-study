import { randomUUID } from 'node:crypto';

function matchesFilters(row, filters) {
  return filters.every(([column, value]) => row[column] === value);
}

class QueryBuilder {
  constructor(store, table) {
    this.store = store;
    this.table = table;
    this.op = 'select';
    this.filters = [];
    this.payload = null;
    this.orderBy = null;
    this.singleMode = null;
  }

  select() {
    if (this.op == null) this.op = 'select';
    return this;
  }

  insert(payload) {
    this.op = 'insert';
    this.payload = payload;
    return this;
  }

  update(payload) {
    this.op = 'update';
    this.payload = payload;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(column, value) {
    this.filters.push([column, value]);
    return this;
  }

  order(column, options = {}) {
    this.orderBy = { column, ascending: options.ascending !== false };
    return this;
  }

  single() {
    this.singleMode = 'strict';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybe';
    return this;
  }

  // Real supabase-js: single() reports "no rows" as an ERROR (PGRST116); maybeSingle() reports it
  // as null data with no error. Collapsing the two hides whether a handler can tell a legitimate
  // 404 apart from a database failure.
  shape(rows) {
    if (this.singleMode === null) return { data: rows, error: null };
    if (rows.length === 1) return { data: rows[0], error: null };
    if (rows.length === 0 && this.singleMode === 'maybe') return { data: null, error: null };
    return {
      data: null,
      error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }
    };
  }

  run() {
    const injected = this.store.faultFor(this.table, this.op);
    if (injected) return { data: null, error: injected };

    const rows = this.store.tables[this.table] || (this.store.tables[this.table] = []);

    if (this.op === 'insert') {
      const created = { id: randomUUID(), created_at: new Date().toISOString(), ...this.payload };
      rows.push(created);
      return this.shape([created]);
    }

    const selected = rows.filter((row) => matchesFilters(row, this.filters));

    if (this.op === 'update') {
      selected.forEach((row) => Object.assign(row, this.payload));
      return this.shape(selected);
    }

    if (this.op === 'delete') {
      this.store.tables[this.table] = rows.filter((row) => !matchesFilters(row, this.filters));
      return this.shape(selected);
    }

    const result = [...selected];
    if (this.orderBy) {
      const { column, ascending } = this.orderBy;
      result.sort((a, b) => {
        if (a[column] === b[column]) return 0;
        const cmp = a[column] < b[column] ? -1 : 1;
        return ascending ? cmp : -cmp;
      });
    }
    return this.shape(result);
  }

  then(resolve, reject) {
    try {
      resolve(this.run());
    } catch (err) {
      reject(err);
    }
  }
}

class StorageBucket {
  constructor(store, bucket) {
    this.store = store;
    this.bucket = bucket;
  }

  async createSignedUrl(path, expiresIn) {
    if (this.store.storageFault) return { data: null, error: this.store.storageFault };
    const token = randomUUID();
    this.store.signedUrls.push({ bucket: this.bucket, path, expiresIn, token });
    return { data: { signedUrl: `https://storage.test/${this.bucket}/${path}?token=${token}` }, error: null };
  }
}

export class FakeSupabase {
  constructor(seed = {}) {
    this.tables = {};
    this.signedUrls = [];
    this.faults = [];
    this.storageFault = null;
    for (const [table, rows] of Object.entries(seed)) {
      this.tables[table] = rows.map((row) => ({ ...row }));
    }
    this.storage = { from: (bucket) => new StorageBucket(this, bucket) };
  }

  // supabase-js returns failures as values, so a fake that can never fail cannot exercise the
  // handling of them. These let a test make a specific query fail the way the real client would.
  failOn({ table, op }, error = { code: '08006', message: 'connection reset by peer' }) {
    this.faults.push({ table, op, error });
    return this;
  }

  failStorage(error = { message: 'storage unavailable' }) {
    this.storageFault = error;
    return this;
  }

  faultFor(table, op) {
    const fault = this.faults.find((f) => f.table === table && (f.op == null || f.op === op));
    return fault ? fault.error : null;
  }

  from(table) {
    return new QueryBuilder(this, table);
  }
}
