// WBS 2.2.3 — Babuyan Expenses
// Assigned Member: Miguel Justin Javier

import { useEffect, useState } from 'react';
import { api, peso, fmtDate } from '../services/api.js';
import PageHeader from './PageHeader.jsx';
import DataTable from './DataTable.jsx';
import '../styles/forms.css';

export default function BabuyanExpenses({
  embedded = false
}) {
  const dept = 'babuyan';

  // Get current local date
  const today = () =>
    new Date(
      Date.now() - new Date().getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);

  // Default expense form
  const blank = {
    batch_id: '',
    category: 'labor',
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

  const [batches, setBatches] = useState([]);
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

  // Load livestock batches
  const loadBatches = async () => {
    try {
      const result = await api.get('/batches');
      setBatches(result);
    } catch (e) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    load();
    loadBatches();
  }, []);

  // Record manual expenses
  const addExpense = async e => {
    e.preventDefault();

    if (saving) return;

    const amount = Number(form.amount);

    if (!form.batch_id) {
      setMsg('Please select a batch.');
      return;
    }

    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      setMsg('Enter a valid whole-number amount.');
      return;
    }

    if (!form.note.trim()) {
      setMsg('Please enter an expense description.');
      return;
    }

    setSaving(true);

    try {
      const result = await api.post('/expenses', {
        department: dept,
        batch_id: Number(form.batch_id),
        category: form.category,
        amount,
        note: form.note.trim(),
        spent_at: form.spent_at
      });

      setMsg(result.message);
      setForm(blank);

      // Refresh expenses after saving
      await load();

    } catch (e) {
      setMsg(e.message);

    } finally {
      setSaving(false);
    }
  };

  // Filter expense records
  const filteredRows = category
    ? data.rows.filter(r => r.category === category)
    : data.rows;

  // Expenses table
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
      key: 'batch_id',
      label: 'Batch',
      render: r =>
        r.batch_id ? `#${r.batch_id}` : '-'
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

  return (
    <>
      {!embedded && (
        <PageHeader
          title="Babuyan Expenses"
          subtitle="Manage livestock business expenses."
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
        Feed and medicine purchase expenses are
        automatically recorded when adding stock.
      </p>

      {/* Total Expenses */}
      <div
        className="card"
        style={{ marginBottom: 20 }}
      >
        <p>Total Expenses</p>

        <h2 style={{ fontSize: 30 }}>
          {peso(data.grandTotal)}
        </h2>
      </div>

      {/* Expense category totals */}
      <div className="chips">

        {data.categories.map(c => (
          <button
            key={c}
            className={`chip ${
              category === c ? 'active' : ''
            }`}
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

      {/* Add Expense Form */}
      <form
        className="card"
        onSubmit={addExpense}
        style={{ marginBottom: 20 }}
      >
        <h3>Add Expense</h3>

        {/* Select Batch */}
        <label className="field-label">
          Batch

          <select
            required
            value={form.batch_id}
            onChange={e =>
              setForm({
                ...form,
                batch_id: e.target.value
              })
            }
          >
            <option value="">
              Select Batch
            </option>

            {batches.map(batch => (
              <option
                key={batch.id}
                value={batch.id}
              >
                Batch #{batch.id}
              </option>
            ))}
          </select>
        </label>

        {/* Expense Category */}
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
            <option value="labor">
              Labor
            </option>

            <option value="utilities">
              Utilities
            </option>

            <option value="veterinary care">
              Veterinary Care Service
            </option>
          </select>
        </label>

        {/* Integer Amount */}
        <label className="field-label">
          Amount

          <input
            required
            type="number"
            min="1"
            step="1"
            placeholder="Enter expense amount"
            value={form.amount}
            onChange={e =>
              setForm({
                ...form,
                amount: e.target.value
              })
            }
          />
        </label>

        {/* Expense Description */}
        <label className="field-label">
          Description

          <input
            required
            maxLength={255}
            placeholder="Example: Caretaker salary"
            value={form.note}
            onChange={e =>
              setForm({
                ...form,
                note: e.target.value
              })
            }
          />
        </label>

        {/* Expense Date */}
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

      {/* Expense Records */}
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