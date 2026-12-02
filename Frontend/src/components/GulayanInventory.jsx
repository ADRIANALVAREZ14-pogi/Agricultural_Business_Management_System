// WBS 2.1.1 — Gulayan Inventory

import { useEffect, useState } from 'react';
import { api, peso } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHeader from './PageHeader.jsx';
import DataTable from './DataTable.jsx';
import MovementLog from './MovementLog.jsx';
import ProductImage from './ProductImage.jsx';
import '../styles/forms.css';

export default function GulayanInventory({ embedded = false }) {
  const dept = 'gulayan';
  const { user } = useAuth();
  const canManage = user.role === 'admin';

  const blank = {
    name: '',
    category: 'vegetable',
    quantity: '',
    cost_per_kg: '',
    low_threshold: 10,
    sell_price: ''
  };

  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [savingStock, setSavingStock] = useState(false);
  const [movementVersion, setMovementVersion] = useState(0);

  const [spoil, setSpoil] = useState({
    item_id: '',
    quantity: ''
  });

  // Load inventory
  const load = () =>
    api.get(`/inventory/${dept}`)
      .then(setItems)
      .catch(e => setMsg(e.message));

  useEffect(() => {
    load();
  }, []);

  // Search products
  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(
      search.trim().toLowerCase()
    )
  );

  // Automatic purchase expense
  const purchaseExpense = Math.round(
    (Number(form.quantity) || 0) *
    (Number(form.cost_per_kg) || 0)
  );

  const run = async (fn, after) => {
    try {
      const result = await fn();
      setMsg(result.message);
      after?.();
      await load();
      setMovementVersion(v => v + 1);
    } catch (e) {
      setMsg(e.message);
    }
  };

  // Add stock
  const addStock = async e => {
    e.preventDefault();

    if (savingStock) return;

    const quantity = Number(form.quantity);
    const cost = Number(form.cost_per_kg);

    if (
      !form.name.trim() ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isSafeInteger(cost) ||
      cost <= 0 ||
      purchaseExpense <= 0
    ) {
      setMsg('Enter valid quantity and purchase cost.');
      return;
    }

    setSavingStock(true);

    try {
      await run(
        () => api.post('/inventory', {
          ...form,
          department: dept,
          quantity,
          cost_per_kg: cost,
          recorded_at: null
        }),
        () => setForm(blank)
      );
    } finally {
      setSavingStock(false);
    }
  };

  // Edit product fields
  const field = (key, props = {}) => (
    <input
      value={editing[key] ?? ''}
      onChange={e =>
        setEditing({
          ...editing,
          [key]: e.target.value
        })
      }
      {...props}
    />
  );

  // Save only visible inventory fields
  const saveItem = id => {
    run(
      () => api.put(`/inventory/${id}`, {
        name: editing.name,
        quantity: editing.quantity,
        cost_per_kg: editing.cost_per_kg,
        low_threshold: editing.low_threshold,
        sell_price: editing.sell_price
      }),
      () => setEditing(null)
    );
  };

  // Inventory table
  const columns = [
    {
      key: 'name',
      label: 'Item',
      render: r =>
        editing?.id === r.id
          ? field('name')
          : (
            <span className="prod-name">
              <ProductImage
                name={r.name}
                size={32}
              />
              {r.name}
            </span>
          )
    },

    {
      key: 'quantity',
      label: 'In stock',
      render: r =>
        editing?.id === r.id
          ? field('quantity', {
              type: 'number',
              min: 0,
              step: '0.001',
              style: { width: 100 }
            })
          : `${r.quantity} kg`
    },

    ...(canManage ? [
      {
        key: 'cost_per_kg',
        label: 'Cost per kg',
        render: r =>
          editing?.id === r.id
            ? field('cost_per_kg', {
                type: 'number',
                min: 0,
                step: 1,
                style: { width: 100 }
              })
            : peso(r.cost_per_kg)
      },

      {
        key: 'low_threshold',
        label: 'Low level',
        render: r =>
          editing?.id === r.id
            ? field('low_threshold', {
                type: 'number',
                min: 0,
                style: { width: 80 }
              })
            : r.low_threshold
      }
    ] : []),

    {
      key: 'sell_price',
      label: 'Selling price',
      render: r =>
        editing?.id === r.id
          ? field('sell_price', {
              type: 'number',
              min: 0,
              step: '0.01',
              style: { width: 100 }
            })
          : `${peso(r.sell_price)} / kg`
    },

    {
      key: 'status',
      label: 'Status',
      render: r => (
        <>
          {r.is_low ? (
            <span className="badge badge-warn">
              Low stock
            </span>
          ) : (
            <span className="badge badge-ok">
              OK
            </span>
          )}

          {Number(r.spoiled) > 0 && (
            <span className="badge badge-bad">
              Spoilage {r.spoiled}
            </span>
          )}
        </>
      )
    },

    ...(canManage ? [
      {
        key: 'actions',
        label: 'Action',
        render: r =>
          editing?.id === r.id ? (
            <div className="row-actions">
              <button
                className="btn-ghost"
                onClick={() => saveItem(r.id)}
              >
                Save
              </button>

              <button
                className="btn-link"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="row-actions">
              <button
                className="btn-ghost"
                onClick={() => setEditing({ ...r })}
              >
                Edit
              </button>

              <button
                className="btn-danger small"
                onClick={() =>
                  window.confirm(`Archive ${r.name}?`) &&
                  run(() => api.del(`/inventory/${r.id}`))
                }
              >
                Delete
              </button>
            </div>
          )
      }
    ] : [])
  ];

  return (
    <>
      {!embedded && (
        <PageHeader
          title="Gulayan Inventory"
          subtitle="Manage vegetable inventory."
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

      {canManage && (
        <div className="form-grid">

          {/* Add Stock */}
          <form className="card" onSubmit={addStock}>
            <h3>Add Stock</h3>

            <input
              required
              placeholder="Item name"
              value={form.name}
              onChange={e =>
                setForm({ ...form, name: e.target.value })
              }
            />

            <input
              required
              type="number"
              min="0.001"
              step="0.001"
              placeholder="Quantity (kg)"
              value={form.quantity}
              onChange={e =>
                setForm({
                  ...form,
                  quantity: e.target.value
                })
              }
            />

            <input
              required
              type="number"
              min="1"
              step="1"
              placeholder="Purchase cost per kg"
              value={form.cost_per_kg}
              onChange={e =>
                setForm({
                  ...form,
                  cost_per_kg: e.target.value
                })
              }
            />

            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Selling price per kg"
              value={form.sell_price}
              onChange={e =>
                setForm({
                  ...form,
                  sell_price: e.target.value
                })
              }
            />

            <label className="field-label">
              Low-stock level
              <input
                type="number"
                min="0"
                value={form.low_threshold}
                onChange={e =>
                  setForm({
                    ...form,
                    low_threshold: e.target.value
                  })
                }
              />
            </label>

            <p className="view-note">
              Purchase Expense:
              {' '}
              <strong>{peso(purchaseExpense)}</strong>
            </p>

            <button
              className="btn-primary"
              disabled={savingStock}
            >
              {savingStock ? 'Saving...' : 'Add Stock'}
            </button>
          </form>

          {/* Record Spoilage */}
          <form
            className="card"
            onSubmit={e => {
              e.preventDefault();

              run(
                () => api.post('/inventory/spoilage', spoil),
                () => setSpoil({
                  item_id: '',
                  quantity: ''
                })
              );
            }}
          >
            <h3>Record Spoilage</h3>

            <select
              required
              value={spoil.item_id}
              onChange={e =>
                setSpoil({
                  ...spoil,
                  item_id: e.target.value
                })
              }
            >
              <option value="">Choose item</option>

              {items.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <input
              required
              type="number"
              min="0.001"
              step="0.001"
              placeholder="Spoiled kilos"
              value={spoil.quantity}
              onChange={e =>
                setSpoil({
                  ...spoil,
                  quantity: e.target.value
                })
              }
            />

            <button className="btn-danger">
              Record Loss
            </button>
          </form>
        </div>
      )}

      {/* Search Bar and Inventory Table */}
      <div className="card">
        <div style={{ marginBottom: 20 }}>
          <h3>Gulayan Products</h3>

          <input
            type="search"
            placeholder="Search vegetable..."
            aria-label="Search vegetable"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: '100%', maxWidth: 350 }}
          />

          <p className="view-note">
            Showing {filteredItems.length} of {items.length} products
          </p>
        </div>

        <DataTable
          columns={columns}
          rows={filteredItems}
          empty="No products found."
        />
      </div>

      {/* Daily Stock Movement and End-of-Day Stock */}
      <MovementLog
        dept={dept}
        key={movementVersion}
      />
    </>
  );
}