// WBS 2.2.2 — Prutasan Expenses

import { useEffect, useState } from 'react';
import { api, peso, fmtDate } from '../services/api.js';
import PageHeader from './PageHeader.jsx';
import DataTable from './DataTable.jsx';
import '../styles/forms.css';

export default function PrutasanExpenses({ embedded = false }) {
  const dept = 'prutasan';

  const today = () =>
    new Date(
      Date.now() - new Date().getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);

  const blank = {
    category: 'logistics',
    amount: '',
    note: '',
    spent_at: today()
  };

  const [data, setData] = useState({
    categories: [],
    rows: [],
    totals: {},
    grandTotal: 0
  });

  const [form, setForm] = useState(blank);
  const [category, setCategory] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  // Load expenses and automatic totals
  const load = async () => {
    try {
      const result = await api.get(`/expenses/${dept}`);
      setData(result);
    } catch (e) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Add manual expense
  const addExpense = async e => {
    e.preventDefault();

    if (saving) return;

    const amount = Number(form.amount);

    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      !form.note.trim()
    ) {
      setMsg('Enter a valid whole-number amount and description.');
      return;
    }

    setSaving(true);

    try {
      const result = await api.post('/expenses', {
        department: dept,
        category: form.category,
        amount,
        note: form.note.trim(),
        spent_at: form.spent_at
      });

      setMsg(result.message);
      setForm(blank);
      await load();

    } catch (e) {
      setMsg(e.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'spent_at',
      label: 'Date',
      render: r => fmtDate(r.spent_at)
    },
    {
      key: 'category',
      label: 'Category',
      render: r => (
        <span className="badge badge-ok">
          {r.category}
        </span>
      )
    },
    {
      key: 'note',
      label: 'Note'
    },
    {
      key: 'amount',
      label: 'Amount',
      render: r => peso(r.amount)
    }
  ];

  const filteredRows = category
    ? data.rows.filter(r => r.category === category)
    : data.rows;

  return (
    <>
      {!embedded && (
        <PageHeader
          title="Prutasan Expenses"
          subtitle="Manage fruit business expenses."
        />
      )}

      {msg && (
        <div
          className="toast"
          onAnimationEnd={() => setMsg('')}
        >
          {msg}
        </div>
      )}

      <p className="view-note">
        Sourcing expenses are automatically recorded
        when adding stock.
      </p>

      {/* Total Expenses */}
      <div className="card" style={{ marginBottom: 20 }}>
        <p>Total Expenses</p>

        <h2 style={{ fontSize: 30 }}>
          {peso(data.grandTotal)}
        </h2>
      </div>

      {/* Category totals */}
      <div className="chips">
        {data.categories.map(c => (
          <button
            key={c}
            className={`chip ${category === c ? 'active' : ''}`}
            onClick={() =>
              setCategory(category === c ? '' : c)
            }
          >
            <span>{c}</span>

            <strong>
              {peso(data.totals[c] || 0)}
            </strong>
          </button>
        ))}
      </div>

      {/* Add Expense */}
      <form
        className="card"
        onSubmit={addExpense}
        style={{ marginBottom: 20 }}
      >
        <h3>Add Expense</h3>

        <label className="field-label">
          Category

          <select
            required
            value={form.category}
            onChange={e =>
              setForm({
                ...form,
                category: e.target.value
              })
            }
          >
            <option value="storage">Storage</option>
            <option value="logistics">Logistics</option>
            <option value="labor">Labor</option>
            <option value="utilities">Utilities</option>
          </select>
        </label>

        <label className="field-label">
          Amount

          <input
            required
            type="number"
            min="1"
            step="1"
            placeholder="Enter amount"
            value={form.amount}
            onChange={e =>
              setForm({
                ...form,
                amount: e.target.value
              })
            }
          />
        </label>

        <label className="field-label">
          Description

          <input
            required
            maxLength={255}
            placeholder="Example: Fruit delivery fee"
            value={form.note}
            onChange={e =>
              setForm({
                ...form,
                note: e.target.value
              })
            }
          />
        </label>

        <label className="field-label">
          Date

          <input
            required
            type="date"
            value={form.spent_at}
            onChange={e =>
              setForm({
                ...form,
                spent_at: e.target.value
              })
            }
          />
        </label>

        <button
          className="btn-primary"
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Add Expense'}
        </button>
      </form>

      {/* Expenses Table */}
      <div className="card">
        <h3>Expense Records</h3>

        <DataTable
          columns={columns}
          rows={filteredRows}
          empty="No expenses found."
        />
      </div>
    </>
  );
}