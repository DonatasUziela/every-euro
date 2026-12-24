import React, { useEffect, useRef } from 'react';
import { cents } from '../../lib/utils.js';

export default function EnvelopeEditor({
  id,
  plan,
  inUse,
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
    onSave(id, { name, limit: cents(data.get('amount')) });
  }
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
