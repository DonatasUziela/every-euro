import React, { useEffect, useRef } from 'react';
import { cents } from '../../lib/utils.js';

export default function EnvelopeEditor({
  id,
  plan,
  categories,
  onClose,
  onSave,
  onDelete,
  busy,
  error,
}) {
  const dialog = useRef(null),
    current = plan.envelopes.get(id);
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
    const selected = data
      .getAll('category')
      .map((value) =>
        value === '' ? null : [...categories.keys()].find((key) => String(key) === value),
      );
    if (!selected.length) return alert('Choose at least one category.');
    onSave(id, { name, limit: cents(data.get('amount')), categoryIds: selected });
  }
  const assignedElsewhere = new Set(
    [...plan.envelopes]
      .filter(([key]) => key !== id)
      .flatMap(([, envelope]) => [...envelope.categoryIds]),
  );
  const sortedCategories = [...categories].sort(([, a], [, b]) => a.localeCompare(b));
  const availableCategories = [[null, '[Unknown]'], ...sortedCategories].filter(
    ([key]) => !assignedElsewhere.has(key),
  );
  return (
    <dialog id="editor" ref={dialog} onCancel={onClose}>
      <form onSubmit={save}>
        <h2>{current ? 'Edit envelope' : 'Add envelope'}</h2>
        <label>
          Envelope name
          <input
            name="title"
            required
            pattern=".*\S.*"
            maxLength={45}
            defaultValue={current?.name ?? ''}
          />
        </label>
        <label>
          Planned (€)
          <input
            name="amount"
            type="number"
            inputMode="decimal"
            min={0}
            max={999999999}
            step=".01"
            required
            defaultValue={current ? current.limit / 100 : ''}
          />
        </label>
        <fieldset>
          <legend>Categories</legend>
          {availableCategories.map(([key, name]) => (
            <label key={key ?? 'unknown'}>
              <input
                type="checkbox"
                name="category"
                value={key ?? ''}
                defaultChecked={current?.categoryIds.has(key) ?? false}
              />{' '}
              {name}
            </label>
          ))}
        </fieldset>
        <small>
          Only categories not assigned to another envelope are shown. Create more on the Categories
          page.
        </small>
        <div className="row">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save
          </button>
        </div>
        {current && (
          <button
            type="button"
            disabled={busy}
            className="danger"
            onClick={() => {
              if (confirm('Remove this envelope and keep its categories and spending?'))
                onDelete(id);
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
