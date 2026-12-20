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
  const sortedCategories = [...categories].sort(([, a], [, b]) => a.localeCompare(b));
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
          {[[null, '[Unknown]'], ...sortedCategories].map(([key, name]) => {
            const owner = [...plan.envelopes.values()].find((e) => e.categoryIds.has(key)),
              checked = !!current && owner === current;
            return (
              <label key={key ?? 'unknown'}>
                <input type="checkbox" name="category" value={key ?? ''} defaultChecked={checked} />{' '}
                {name}
                {!checked && owner ? ' · ' + owner.name : ''}
              </label>
            );
          })}
        </fieldset>
        <small>
          Selecting a category moves it and this month’s spending here. Create more on the
          Categories page.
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
