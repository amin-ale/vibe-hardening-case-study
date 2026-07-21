import { supabase } from './supabaseClient.js';

async function authHeader() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeader()),
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.error || `request failed with status ${res.status}`);
  }
  return res.json();
}

export const api = {
  listExpenses: () => request('/expenses'),
  getExpense: (id) => request(`/expenses/${id}`),
  createExpense: (body) => request('/expenses', { method: 'POST', body: JSON.stringify(body) }),
  updateExpense: (id, body) => request(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteExpense: (id) => request(`/expenses/${id}`, { method: 'DELETE' }),
  categorize: (id, body) => request(`/expenses/${id}/categorize`, { method: 'POST', body: JSON.stringify(body) }),
  receiptUrl: (id) => request(`/receipts/${id}/signed-url`)
};
