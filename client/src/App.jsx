import React, { useEffect, useState } from 'react';
import { api } from './lib/api.js';

function money(cents, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format((cents || 0) / 100);
}

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  async function run(action) {
    try {
      setError('');
      await action();
    } catch (err) {
      setError(err.message);
    }
  }

  async function refresh() {
    const rows = await api.listExpenses();
    setExpenses(Array.isArray(rows) ? rows : []);
  }

  useEffect(() => {
    run(refresh);
  }, []);

  async function addExpense(e) {
    e.preventDefault();
    await run(async () => {
      await api.createExpense({
        vendor,
        amount_cents: Math.round(Number(amount) * 100),
        currency: 'USD',
        description,
        spent_on: new Date().toISOString().slice(0, 10)
      });
      setVendor('');
      setAmount('');
      setDescription('');
      await refresh();
    });
  }

  async function categorize(id) {
    await run(async () => {
      const expense = expenses.find((x) => x.id === id);
      await api.categorize(id, { vendor: expense.vendor, description: expense.description });
      await refresh();
    });
  }

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 720, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Receiptly</h1>
      <p>Track business expenses and auto-categorize them.</p>

      {error && (
        <p role="alert" style={{ color: '#b00020' }}>
          {error === 'authentication required' ? 'Please sign in to view your expenses.' : error}
        </p>
      )}

      <form onSubmit={addExpense} style={{ display: 'grid', gap: 8, marginBottom: 24 }}>
        <input placeholder="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)} />
        <input placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <button type="submit">Add expense</button>
      </form>

      <table width="100%">
        <thead>
          <tr>
            <th align="left">Vendor</th>
            <th align="left">Amount</th>
            <th align="left">Category</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {expenses.map((x) => (
            <tr key={x.id}>
              <td>{x.vendor}</td>
              <td>{money(x.amount_cents, x.currency)}</td>
              <td>{x.category || '—'}</td>
              <td>
                <button onClick={() => categorize(x.id)}>Categorize</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
