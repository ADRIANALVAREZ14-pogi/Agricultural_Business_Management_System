// WBS 2.1.5 — Monthly Physical Audit and Stock Adjustment
// Assigned Member(s): Miguel Justin Javier

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, fmtDate } from '../services/api.js';
import PageHeader from './PageHeader.jsx';
import DataTable from './DataTable.jsx';
import '../styles/forms.css';

// Status colors
const STATUS_BADGE = {
  pending: 'badge-warn',
  approved: 'badge-ok',
  rejected: 'badge-bad'
};

// Validate actual stock
const valid = v =>
  v != null &&
  v !== '' &&
  Number.isFinite(Number(v)) &&
  Number(v) >= 0 &&
  Math.abs(
    Number(v) * 1000 - Math.round(Number(v) * 1000)
  ) < 0.000001;

// Calculate stock difference
const diff = (actual, stock) =>
  Math.round((Number(actual) - Number(stock)) * 1000) / 1000;

// Format weight
const kg = n => `${Number(n).toFixed(3)} kg`;

const signed = n =>
  `${Number(n) > 0 ? '+' : ''}${kg(n)}`;

export default function Audit() {
  const { dept } = useParams();

  const [items, setItems] = useState([]);
  const [log, setLog] = useState([]);

  const [schedule, setSchedule] = useState({
    day: 25,
    due: false,
    lastAudit: ''
  });

  const [counts, setCounts] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  // Load inventory, audit history and schedule
  const load = async () => {
    const [i, l, s] = await Promise.all([
      api.get(`/inventory/${dept}`),
      api.get(`/audit/${dept}`),
      api.get(`/audit/${dept}/schedule`)
    ]);

    setItems(i);
    setLog(l);
    setSchedule(s);
    setReady(true);
  };

  // Load data when department changes
  useEffect(() => {
    setReady(false);
    setCounts({});
    setMsg('');

    load().catch(e => setMsg(e.message));
  }, [dept]);

  // Count products with actual stock input
  const counted = items.filter(
    r => valid(counts[r.id])
  );

  // Count products with stock differences
  const discrepancies = counted.filter(
    r => diff(counts[r.id], r.quantity) !== 0
  ).length;

  // Count pending adjustments
  const pending = log.filter(
    r => r.status === 'pending'
  ).length;

  // Check if all products have been counted
  const complete =
    ready &&
    items.length > 0 &&
    counted.length === items.length;

  // Handle API requests
  const run = async (fn, after) => {
    setBusy(true);
    setMsg('');

    try {
      const r = await fn();

      setMsg(r.message);

      after?.();

      await load();

    } catch (e) {
      setMsg(e.message);

    } finally {
      setBusy(false);
    }
  };

  // Submit monthly physical count
  const submit = () => {
    if (!complete || busy) return;

    run(
      () => api.post('/audit', {
        department: dept,

        counts: items.map(r => ({
          item_id: r.id,
          counted: Number(counts[r.id])
        }))
      }),

      () => setCounts({})
    );
  };

  return (
    <>
      <PageHeader
        title={`${dept} Monthly Audit`}
        subtitle="Compare system stock with actual weighed stock."
      />

      {/* Notification message */}
      {msg && (
        <div className="card" role="status">
          {msg}
        </div>
      )}

      {/* Monthly audit reminder */}
      {schedule.due && (
        <div className="warn-banner">
          Monthly audit is due.
        </div>
      )}

      {/* 1. Audit Schedule */}
      <div className="card">

        <h3>1. Audit Schedule</h3>

        <div
          className="filter-row"
          style={{ alignItems: 'center' }}
        >
          <span>Day of each month</span>

          <input
            aria-label="Audit day"
            type="number"
            min="1"
            max="28"
            step="1"
            value={schedule.day}
            disabled={busy}
            onChange={e =>
              setSchedule({
                ...schedule,
                day: e.target.value
              })
            }
          />

          <button
            className="btn-ghost"
            disabled={
              busy ||
              !Number.isInteger(Number(schedule.day)) ||
              Number(schedule.day) < 1 ||
              Number(schedule.day) > 28
            }
            onClick={() =>
              run(() =>
                api.put(`/audit/${dept}/schedule`, {
                  day: Number(schedule.day)
                })
              )
            }
          >
            Save schedule
          </button>
        </div>

        <p>
          Last audit submitted: {
            schedule.lastAudit || 'None yet'
          }
        </p>

        <p>
          Pending corrections: {pending}
        </p>

      </div>

      {/* 2. Physical Stock Count */}
      <div className="card">

        <h3>2. Physical Stock Count</h3>

        <p>
          Weigh each product and enter its actual stock in kg.
          Enter 0 if none remains.
          Do not include stock already sold.
        </p>

        {/* Audit summary */}
        <div
          className="filter-row"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 24
          }}
        >
          <span>
            Total products: <b>{items.length}</b>
          </span>

          <span>
            Counted: <b>{counted.length}/{items.length}</b>
          </span>

          <span>
            Discrepancies: <b>{discrepancies}</b>
          </span>
        </div>

        {/* Physical count table */}
        <DataTable
          empty="No items to audit."
          rows={items}
          columns={[
            {
              key: 'name',
              label: 'Product'
            },

            {
              key: 'quantity',
              label: 'System Stock (kg)',
              render: r => kg(r.quantity)
            },

            {
              key: 'counted',
              label: 'Actual Stock (kg)',

              render: r => (
                <input
                  aria-label={`Actual stock of ${r.name}`}
                  type="number"
                  min="0"
                  step="0.001"
                  placeholder="Enter kg"
                  style={{
                    width: 120,
                    margin: 0
                  }}
                  disabled={busy}
                  value={counts[r.id] ?? ''}
                  onChange={e =>
                    setCounts(c => ({
                      ...c,
                      [r.id]: e.target.value
                    }))
                  }
                />
              )
            },

            // Automatic stock difference
            {
              key: 'difference',
              label: 'Difference',

              render: r =>
                valid(counts[r.id])
                  ? signed(
                      diff(counts[r.id], r.quantity)
                    )
                  : '—'
            },

            // Automatic stock status
            {
              key: 'status',
              label: 'Status',

              render: r => {
                if (!valid(counts[r.id])) {
                  return 'Not counted';
                }

                const d = diff(
                  counts[r.id],
                  r.quantity
                );

                return (
                  <span
                    className={`badge ${
                      d === 0
                        ? 'badge-ok'
                        : d < 0
                          ? 'badge-bad'
                          : 'badge-warn'
                    }`}
                  >
                    {
                      d === 0
                        ? 'Matched'
                        : d < 0
                          ? 'Shortage'
                          : 'Excess'
                    }
                  </span>
                );
              }
            }
          ]}
        />

        {/* Complete count validation */}
        <p>
          {
            complete
              ? 'All products counted. Ready to submit.'
              : 'Complete all physical counts before submitting.'
          }
        </p>

        <button
          className="btn-primary"
          disabled={!complete || busy}
          onClick={submit}
        >
          {
            busy
              ? 'Please wait...'
              : 'Submit Monthly Audit'
          }
        </button>

      </div>

      {/* 3. Stock Adjustment History */}
      <div className="card">

        <h3>3. Stock Adjustment History</h3>

        <p>
          Approve verified differences to update inventory.
          Reject incorrect counts.
          If stock changed after counting, recount before approving.
        </p>

        <DataTable
          empty="No adjustments yet."
          rows={log}
          columns={[
            {
              key: 'created_at',
              label: 'Date',
              render: r => fmtDate(r.created_at)
            },

            {
              key: 'name',
              label: 'Product'
            },

            {
              key: 'system_qty',
              label: 'System Stock',
              render: r => kg(r.system_qty)
            },

            {
              key: 'counted_qty',
              label: 'Actual Stock',
              render: r => kg(r.counted_qty)
            },

            {
              key: 'difference',
              label: 'Difference',
              render: r => signed(r.difference)
            },

            {
              key: 'status',
              label: 'Status',

              render: r => (
                <span
                  className={`badge ${
                    STATUS_BADGE[r.status] || ''
                  }`}
                >
                  {r.status}
                </span>
              )
            },

            // Approve or reject stock adjustment
            {
              key: 'actions',
              label: 'Action',

              render: r =>
                r.status === 'pending' && (
                  <div className="row-actions">

                    <button
                      className="btn-ghost"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api.post(`/audit/${r.id}/approve`)
                        )
                      }
                    >
                      Approve
                    </button>

                    <button
                      className="btn-danger small"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api.post(`/audit/${r.id}/reject`)
                        )
                      }
                    >
                      Reject
                    </button>

                  </div>
                )
            }
          ]}
        />

      </div>
    </>
  );
}