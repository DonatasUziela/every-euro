import React, { useEffect, useRef, useState } from 'react';
import { routes } from '../../features/routing.ts';
import { cents } from '../../lib/utils.js';

import { monthlyShare } from '../../lib/yearlyPlans.js';

export default function EnvelopeEditor({
  id,
  plan,
  month,
  inUse,
  onClose,
  onSave,
  onDelete,
  busy,
  error,
}) {
  const dialog = useRef(null),
    current = plan.envelopes.get(id);
  const [type, setType] = useState(current?.yearlyPlanId ? 'yearly' : 'monthly');
  const [selection, setSelection] = useState(String(current?.yearlyPlanId ?? ''));
  const [title, setTitle] = useState(current?.name ?? '');
  const [amount, setAmount] = useState(current ? current.limit / 100 : '');
  const year = month.slice(0, 4);
  const options = plan.yearlyPlans.filter(
    (p) => ![...plan.envelopes.values()].some((e) => e.id !== id && e.yearlyPlanId === p.id),
  );
  const linked = type === 'yearly' ? options.find((p) => String(p.id) === selection) : null;
  function choose(value) {
    const next = options.find((p) => String(p.id) === value);
    setSelection(value);
    if (!current && next) {
      setTitle(next.name);
      setAmount(monthlyShare(next.target, month) / 100);
    }
  }
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget),
      name = data.get('title').trim();
    if (
      [...plan.envelopes].some(
        ([key, e]) => key !== id && e.name.toLowerCase() === name.toLowerCase(),
      )
    )
      return alert('That envelope already exists.');
    onSave(id, {
      name,
      description: data.get('description').trim() || null,
      limit: cents(data.get('amount')),
      yearlyPlanId: linked?.id ?? null,
    });
  }
  return (
    <dialog id="editor" ref={dialog} onCancel={onClose}>
      <form onSubmit={save}>
        <h2>{current ? 'Edit envelope' : 'Add envelope'}</h2>
        <label>
          Envelope type
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setSelection('');
            }}
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </label>
        {type === 'yearly' && (
          <>
            <label>
              Yearly plan ({year})
              <select value={selection} onChange={(event) => choose(event.target.value)} required>
                <option value="">Select a yearly plan</option>
                {options.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <a className="yearly-link" href={routes.year(year)}>
                Manage yearly plans · {year}
              </a>
              {linked?.description && <small className="description">{linked.description}</small>}
            </div>
          </>
        )}
        <label>
          Envelope name
          <input
            name="title"
            required
            pattern=".*\S.*"
            maxLength={45}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          Envelope description (optional)
          <textarea name="description" rows={3} defaultValue={current?.description ?? ''} />
        </label>
        <label>
          Planned this month (€)
          <input
            name="amount"
            type="number"
            inputMode="decimal"
            min={0}
            max={999999999}
            step=".01"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <div className="row">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save
          </button>
        </div>
        {inUse && <small>Move or unassign spending before removing this envelope.</small>}
        {current && !inUse && (
          <button
            type="button"
            disabled={busy}
            className="danger"
            onClick={() => {
              if (confirm('Remove this envelope?')) onDelete(id);
            }}
          >
            Remove envelope
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>
  );
}
