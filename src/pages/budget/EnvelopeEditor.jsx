import React, { useEffect, useRef, useState } from 'react';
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
  const [selection, setSelection] = useState(String(current?.yearlyPlanId ?? ''));
  const [title, setTitle] = useState(current?.name ?? '');
  const [amount, setAmount] = useState(current ? current.limit / 100 : '');
  const [target, setTarget] = useState('');
  const [override, setOverride] = useState(true);
  const options = plan.yearlyPlans.filter(
    (p) => ![...plan.envelopes.values()].some((e) => e.id !== id && e.yearlyPlanId === p.id),
  );
  const linked = options.find((p) => String(p.id) === selection);
  function choose(value) {
    const next = options.find((p) => String(p.id) === value);
    setSelection(value);
    setTitle(next?.name ?? current?.name ?? title);
    setTarget('');
    setOverride(!value || (next?.id === current?.yearlyPlanId && Boolean(next)));
    setAmount(current ? current.limit / 100 : '');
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
    if (
      selection === 'new' &&
      plan.yearlyPlans.some((p) => p.name.toLowerCase() === name.toLowerCase())
    )
      return alert('That yearly plan already exists. Select it from the list.');
    let settings;
    if (selection) {
      const annual = cents(data.get('target'));
      const opening = cents(data.get('initial'));
      const description = data.get('description').trim() || null;
      const changed = description !== (linked?.description ?? null);
      if (annual !== linked?.target || opening !== linked?.initial || changed) {
        settings = { target: annual, initial: opening };
        if (changed) settings.description = description;
      }
    }
    onSave(
      id,
      { name, limit: cents(data.get('amount')), yearlyPlanId: linked?.id ?? null },
      settings,
    );
  }
  return (
    <dialog id="editor" ref={dialog} onCancel={onClose}>
      <form onSubmit={save}>
        <h2>{current ? 'Edit envelope' : 'Add envelope'}</h2>
        <label>
          Yearly plan ({month.slice(0, 4)})
          <select value={selection} onChange={(event) => choose(event.target.value)}>
            <option value="">None · monthly only</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="new">+ New yearly plan</option>
          </select>
        </label>
        <label>
          {selection === 'new' ? 'Envelope and plan name' : 'Envelope name'}
          <input
            name="title"
            required
            pattern=".*\S.*"
            maxLength={45}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {selection && <YearlyFields key={selection} linked={linked} onTarget={setTarget} />}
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
            value={
              override
                ? amount
                : monthlyShare(target !== '' ? cents(target) : (linked?.target ?? 0), month) / 100
            }
            onChange={(event) => {
              setOverride(true);
              setAmount(event.target.value);
            }}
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

function YearlyFields({ linked, onTarget }) {
  return (
    <>
      <label>
        Yearly plan description (optional)
        <textarea name="description" rows={3} defaultValue={linked?.description ?? ''} />
      </label>
      <label>
        Yearly target (€)
        <input
          name="target"
          type="number"
          min="0"
          max="999999999"
          step=".01"
          required
          defaultValue={linked ? linked.target / 100 : ''}
          onChange={(event) => onTarget(event.target.value)}
        />
      </label>
      <label>
        Initial savings (€)
        <input
          name="initial"
          type="number"
          min="0"
          max="999999999"
          step=".01"
          required
          defaultValue={(linked?.initial ?? 0) / 100}
        />
      </label>
      <small>
        New months default to 1/12 of the target. Initial savings apply once across the year.
        Existing monthly allocations stay unchanged.
      </small>
    </>
  );
}
