const currentUserId = () => localStorage.getItem('userId') || '';

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': currentUserId(),
      ...(options.headers || {})
    }
  });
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
