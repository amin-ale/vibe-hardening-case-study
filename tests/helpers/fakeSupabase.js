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
    this.wantSingle = false;
  }

  select() {
    if (this.op === null) this.op = 'select';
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
    this.wantSingle = true;
    return this;
  }

  maybeSingle() {
    this.wantSingle = true;
    return this;
  }

  run() {
    const rows = this.store.tables[this.table] || (this.store.tables[this.table] = []);

    if (this.op === 'insert') {
      const created = { id: randomUUID(), created_at: new Date().toISOString(), ...this.payload };
      rows.push(created);
      return { data: this.wantSingle ? created : [created], error: null };
    }

    const selected = rows.filter((row) => matchesFilters(row, this.filters));

    if (this.op === 'update') {
      selected.forEach((row) => Object.assign(row, this.payload));
      return { data: this.wantSingle ? selected[0] ?? null : selected, error: null };
    }

    if (this.op === 'delete') {
      this.store.tables[this.table] = rows.filter((row) => !matchesFilters(row, this.filters));
      return { data: selected, error: null };
    }

    let result = [...selected];
    if (this.orderBy) {
      const { column, ascending } = this.orderBy;
      result.sort((a, b) => {
        if (a[column] === b[column]) return 0;
        const cmp = a[column] < b[column] ? -1 : 1;
        return ascending ? cmp : -cmp;
      });
    }
    return { data: this.wantSingle ? result[0] ?? null : result, error: null };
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
    const token = randomUUID();
    this.store.signedUrls.push({ bucket: this.bucket, path, expiresIn, token });
    return { data: { signedUrl: `https://storage.test/${this.bucket}/${path}?token=${token}` }, error: null };
  }
}

export class FakeSupabase {
  constructor(seed = {}) {
    this.tables = {};
    this.signedUrls = [];
    for (const [table, rows] of Object.entries(seed)) {
      this.tables[table] = rows.map((row) => ({ ...row }));
    }
    this.storage = { from: (bucket) => new StorageBucket(this, bucket) };
  }

  from(table) {
    return new QueryBuilder(this, table);
  }
}
