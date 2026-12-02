// Pos.jsx - Sales (POS) ng Gulayan at Prutasan staff
// Pumili ng product -> Cart -> Complete Sale.
// Awtomatikong nababawasan ang inventory.

import { useEffect, useMemo, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { api, peso } from '../services/api.js';
import ProductImage from './ProductImage.jsx';
import '../styles/pos.css';

// Mga category chip
const GROUPS = {
  gulayan: {
    Leafy: ['kangkong', 'pechay', 'repolyo'],
    'Root Crops': ['sibuyas'],
    Legumes: ['sitaw', 'okra']
  },
  prutasan: {
    Mango: ['mango'],
    Saging: ['saging'],
    Bayabas: ['bayabas'],
    Pakwan: ['pakwan']
  },
};

export default function Pos() {
  const { dept } = useParams();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [chip, setChip] = useState('All');
  const [view, setView] = useState('grid');
  const [cart, setCart] = useState({});
  const [selection, setSelection] = useState(null);
  const [cash, setCash] = useState('');
  const reference = useRef(null);

  const altUnit = dept === 'gulayan' ? 'bundle' : 'piece';

  const label = u => u === 'bundle' ? 'tali' : u;

  const priceFor = (i, u) => Number(
    u === 'kg'
      ? i?.sell_price
      : u === 'piece' && dept === 'gulayan'
        ? i?.piece_price
        : i?.alternate_price
  );

  const weightFor = (i, u) => Number(
    u === 'piece' && dept === 'gulayan'
      ? i?.piece_weight
      : i?.alternate_weight
  );

  const units = i => [
    'kg',
    altUnit,
    ...(dept === 'gulayan' ? ['piece'] : [])
  ].filter(u => priceFor(i, u) > 0);

  const round = (n, p = 3) =>
    Math.round((n + Number.EPSILON) * 10 ** p) / 10 ** p;

  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  // Load inventory products
  const load = () =>
    api.get(`/inventory/${dept}`)
      .then(setItems)
      .catch(e => setMsg(e.message));

  useEffect(() => {
    load();
    setCart({});
    reference.current = null;
    setCash('');
    setSelection(null);
    setChip('All');
    setCartOpen(false);
  }, [dept]);

  // Product categories
  const groups = GROUPS[dept] || {};
  const chips = ['All', ...Object.keys(groups), 'Others'];

  const inChip = name => {
    if (chip === 'All') return true;

    const n = name.toLowerCase();

    if (chip === 'Others') {
      return !Object.values(groups).some(
        list => list.includes(n)
      );
    }

    return (groups[chip] || []).includes(n);
  };

  // Search products
  const shown = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) &&
    inChip(i.name)
  );

  const byId = useMemo(
    () => Object.fromEntries(items.map(i => [i.id, i])),
    [items]
  );

  // Cart records
  const lines = Object.entries(cart)
    .map(([key, l]) => ({
      ...l,
      key,
      item: byId[l.item_id]
    }))
    .filter(l => l.item);

  // Calculate total amount
  const total = round(
    lines.reduce(
      (a, l) => a + round(l.quantity * l.price, 2),
      0
    ),
    2
  );

  const selectedItem = selection && byId[selection.item_id];

  // Automatic weight computation
  const selectedWeight = selection
    ? selection.unit === 'kg'
      ? Number(selection.quantity)
      : round(
          Number(selection.quantity) *
          weightFor(selectedItem, selection.unit)
        )
    : 0;

  const selectedPrice = priceFor(
    selectedItem,
    selection?.unit
  );

  // Open product selection
  const openProduct = i => setSelection({
    item_id: i.id,
    unit: units(i)[0] || 'kg',
    quantity: '1'
  });

  // Add selected product to cart
  const addSelected = () => {
    const q = Number(selection.quantity);

    const used = lines
      .filter(l => l.item_id === selectedItem.id)
      .reduce((a, l) => a + l.weight, 0);

    if (
      !Number.isFinite(q) ||
      q <= 0 ||
      q !== round(q) ||
      !Number.isFinite(selectedWeight) ||
      selectedWeight <= 0 ||
      selectedWeight !== round(selectedWeight) ||
      !(selectedPrice > 0) ||
      (selection.unit !== 'kg' && !Number.isInteger(q)) ||
      round(used + selectedWeight) >
        Number(selectedItem.quantity)
    ) {
      setMsg(
        'Invalid quantity or insufficient stock. For tali/piece, ask admin to configure the conversion weight if missing.'
      );
      return;
    }

    const key = Date.now() + '-' + Math.random();

    setCart(c => ({
      ...c,
      [key]: {
        ...selection,
        quantity: q,
        weight: selectedWeight,
        price: selectedPrice
      }
    }));

    reference.current = null;
    setSelection(null);
  };

  // Close mobile cart when empty
  useEffect(() => {
    if (!lines.length) setCartOpen(false);
  }, [lines.length]);

  useEffect(() => {
    document.body.style.overflow = cartOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [cartOpen]);

  // Complete sale and deduct inventory
  const complete = async () => {
    if (
      busy ||
      !lines.length ||
      Number(cash) < total
    ) return;

    setBusy(true);

    if (!reference.current) {
      reference.current =
        globalThis.crypto?.randomUUID?.() ||
        Date.now() + '-' + Math.random();
    }

    try {
      const r = await api.post('/pos-checkout', {
        department: dept,
        reference: reference.current,
        cash: Number(cash),
        lines: lines.map(l => ({
          item_id: l.item_id,
          unit: l.unit,
          quantity: l.quantity,
          expected_price: l.price
        }))
      });

      setMsg(
        `Sale completed. Total ${peso(r.total)} • Change ${peso(
          Number(cash) - Number(r.total)
        )}`
      );

      setCart({});
      setCash('');
      reference.current = null;
      setCartOpen(false);
      load();

    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {msg && (
        <div
          className="toast"
          onAnimationEnd={() => setMsg('')}
        >
          {msg}
        </div>
      )}

      <div className="pos-head">
        <h1>{dept} Sales (POS)</h1>

        <p>
          Point of Sale •{' '}
          {dept === 'gulayan' ? 'Vegetables' : 'Fruits'}
          {' '}Department
        </p>
      </div>

      <div className="pos-layout">

        {/* Product list */}
        <section className="card pos-products">

          <div className="pos-tools">
            <input
              className="pos-search"
              placeholder={
                dept === 'gulayan'
                  ? 'Search vegetable...'
                  : 'Search fruit...'
              }
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <div className="view-toggle">
              <button
                className={view === 'grid' ? 'on' : ''}
                onClick={() => setView('grid')}
                aria-label="Grid view"
              >
                ▦
              </button>

              <button
                className={view === 'list' ? 'on' : ''}
                onClick={() => setView('list')}
                aria-label="List view"
              >
                ☰
              </button>
            </div>
          </div>

          {/* Product categories */}
          <div className="chip-row">
            {chips.map(c => (
              <button
                key={c}
                className={`pos-chip ${
                  chip === c ? 'active' : ''
                }`}
                onClick={() => setChip(c)}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Display products */}
          <div
            className={
              view === 'grid'
                ? 'product-grid'
                : 'product-list'
            }
          >
            {shown.map(i => {
              const out =
                Number(i.quantity) <= 0 ||
                !units(i).length;

              const inCart = lines
                .filter(l => l.item_id === i.id)
                .reduce((a, l) => a + l.weight, 0);

              return (
                <div
                  className={`product-card ${
                    inCart ? 'in-cart' : ''
                  }`}
                  key={i.id}
                >
                  <ProductImage
                    name={i.name}
                    size={view === 'grid' ? 72 : 48}
                  />

                  <div className="product-info">
                    <strong>{i.name}</strong>

                    <span className="product-price">
                      {Number(i.sell_price) > 0
                        ? `${peso(i.sell_price)} / kg`
                        : '—'}
                    </span>

                    {units(i)
                      .filter(u => u !== 'kg')
                      .map(u => (
                        <span
                          key={u}
                          className="product-price"
                        >
                          {peso(priceFor(i, u))} / {label(u)}
                        </span>
                      ))}

                    <small>
                      Stock: {Number(i.quantity).toFixed(2)} kg
                    </small>
                  </div>

                  <button
                    className="btn-primary pos-add"
                    disabled={out || busy}
                    onClick={() => openProduct(i)}
                  >
                    {out ? 'Unavailable' : '+ Add'}
                  </button>
                </div>
              );
            })}

            {!shown.length && (
              <div className="empty-state">
                No products found.
              </div>
            )}
          </div>
        </section>

        {/* Shopping cart */}
        <aside
          className={`card pos-cart ${
            cartOpen ? 'open' : ''
          }`}
          aria-label="Cart"
        >
          <div
            className="cart-grab"
            aria-hidden="true"
          />

          {/* Cart header - Clear button only */}
          <div className="cart-head">
            <h3>Cart ({lines.length})</h3>

            <div className="cart-head-actions">
              <button
                className="btn-ghost small-btn"
                onClick={() => {
                  setCart({});
                  reference.current = null;
                }}
                disabled={!lines.length || busy}
              >
                Clear
              </button>
            </div>
          </div>

          {/* Cart products */}
          <div className="cart-lines">
            {lines.map(l => (
              <div className="cart-line" key={l.key}>

                <span className="cart-img">
                  <ProductImage
                    name={l.item.name}
                    size={44}
                  />
                </span>

                <div className="cart-name">
                  <strong>{l.item.name}</strong>

                  <small>
                    {l.quantity} {label(l.unit)}
                    {' × '}{peso(l.price)}
                    {' · '}{l.weight.toFixed(3)} kg
                  </small>
                </div>

                <b className="cart-amt">
                  {peso(round(l.quantity * l.price, 2))}
                </b>

                <button
                  disabled={busy}
                  className="btn-ghost"
                  onClick={() => {
                    setCart(c =>
                      Object.fromEntries(
                        Object.entries(c).filter(
                          ([k]) => k !== l.key
                        )
                      )
                    );

                    reference.current = null;
                  }}
                >
                  Remove
                </button>
              </div>
            ))}

            {!lines.length && (
              <div className="empty-state">
                Cart is empty.
              </div>
            )}
          </div>

          {/* Payment and total */}
          <div className="cart-foot">

            <div className="cart-total">
              <span>Total</span>
              <strong>{peso(total)}</strong>
            </div>

            <div className="pay-label">
              Payment: Cash only
            </div>

            <label>
              Cash received

              <input
                type="number"
                min="0"
                step="0.01"
                disabled={busy}
                value={cash}
                onChange={e => setCash(e.target.value)}
              />
            </label>

            <div>
              Change: {peso(
                Math.max(0, Number(cash) - total)
              )}
            </div>

            <button
              className="btn-primary complete-btn"
              disabled={
                !lines.length ||
                busy ||
                Number(cash) < total
              }
              onClick={complete}
            >
              {busy ? 'Saving...' : 'Complete Sale'}
            </button>
          </div>
        </aside>
      </div>

      {/* Selling unit selection */}
      {selection && selectedItem && (
        <div className="pos-unit-overlay">

          <section
            className="card pos-unit-dialog"
            role="dialog"
            aria-modal="true"
          >
            <h3>{selectedItem.name}</h3>

            <small>
              Available: {selectedItem.quantity} kg
            </small>

            <label>
              Selling unit

              <select
                value={selection.unit}
                onChange={e =>
                  setSelection({
                    ...selection,
                    unit: e.target.value,
                    quantity: '1'
                  })
                }
              >
                {units(selectedItem).map(u => (
                  <option key={u} value={u}>
                    Per {u === 'kg' ? 'kilo' : label(u)}
                  </option>
                ))}
              </select>
            </label>

            {/* Quick kilo selection */}
            {selection.unit === 'kg' && (
              <div className="chip-row">
                {[
                  ['¼ kg', '0.25'],
                  ['½ kg', '0.5'],
                  ['¾ kg', '0.75'],
                  ['1 kg', '1']
                ].map(([label, q]) => (
                  <button
                    className="pos-chip"
                    key={q}
                    onClick={() =>
                      setSelection({
                        ...selection,
                        quantity: q
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <label>
              Quantity ({label(selection.unit)})

              <input
                type="number"
                min={
                  selection.unit === 'kg' ? '0.001' : '1'
                }
                step={
                  selection.unit === 'kg' ? '0.001' : '1'
                }
                value={selection.quantity}
                onChange={e =>
                  setSelection({
                    ...selection,
                    quantity: e.target.value
                  })
                }
              />
            </label>

            <p>
              {selection.unit === 'kg'
                ? 'Stock deduction'
                : 'Estimated stock deduction'}
              : {selectedWeight.toFixed(3)} kg
            </p>

            <strong>
              Total: {peso(
                round(
                  Number(selection.quantity) * selectedPrice,
                  2
                )
              )}
            </strong>

            <div className="row">
              <button
                className="btn-primary"
                onClick={addSelected}
              >
                Add to Cart
              </button>

              <button
                className="btn-ghost"
                onClick={() => setSelection(null)}
              >
                Cancel
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Mobile cart overlay */}
      {cartOpen && (
        <div
          className="cart-scrim"
          onClick={() => setCartOpen(false)}
        />
      )}

      {/* Mobile floating cart */}
      {lines.length > 0 && !cartOpen && (
        <button
          className="cart-bar"
          onClick={() => setCartOpen(true)}
        >
          <span className="cart-bar-count">
            {lines.length}
          </span>

          <span className="cart-bar-label">
            View cart
          </span>

          <strong>{peso(total)}</strong>
        </button>
      )}
    </>
  );
}