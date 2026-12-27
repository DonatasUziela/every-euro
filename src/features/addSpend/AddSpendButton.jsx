import React, { useEffect, useRef, useState } from 'react';
import { useContext } from 'react';
import { ApiContext } from '../../api/provider.jsx';
import { useBudgets } from '../../api/budget/index.js';
import { useCreateExpense, usePeople } from '../../api/expenses/index.js';
import { cents, localDate, monthKey } from '../../lib/utils.js';
import EnvelopeSelect, { selectedEnvelope } from './EnvelopeSelect.jsx';

export default function AddSpendButton({ selectedMonth }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="primary"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        + Add spend
      </button>
      {open && <AddSpendModal selectedMonth={selectedMonth} onClose={() => setOpen(false)} />}
    </>
  );
}

function AddSpendModal({ selectedMonth, onClose }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { isDemo, userId } = useContext(ApiContext);
  const createExpense = useCreateExpense();
  const peopleQuery = usePeople();
  const { data: people } = peopleQuery;
  const envelopes = useBudgets().data.get(selectedMonth)?.envelopes;
  const today = localDate();
  const defaultDate = monthKey(today) === selectedMonth ? today : selectedMonth;
  const [year, monthNumber] = selectedMonth.split('-').map(Number);
  const lastDay = localDate(new Date(year, monthNumber, 0));

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function save(event) {
    event.preventDefault();
    if (busy || !people) return;
    const data = new FormData(event.currentTarget);
    const personName = data.get('person');
    const personId = isDemo ? [...people].find(([, name]) => name === personName)?.[0] : personName;
    const day = data.get('date');
    setBusy(true);
    setError('');
    try {
      await createExpense.mutateAsync([
        {
          date: day,
          envelopeId: selectedEnvelope(envelopes, data),
          personId,
          personName,
          amount: cents(data.get('amount')),
          comment: data.get('comment').trim() || null,
        },
      ]);

      dialog.current?.close();
    } catch {
      setError('Could not save spending. Try again.');
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="add-spend-title"
      onClose={onClose}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
    >
      <form onSubmit={save}>
        <h2 id="add-spend-title">Add spend</h2>
        <label>
          Amount (€)
          <input
            name="amount"
            type="number"
            inputMode="decimal"
            min={0.01}
            max={999999999}
            step=".01"
            required
            defaultValue=""
          />
        </label>
        <label>
          Date
          <input
            type="date"
            name="date"
            min={selectedMonth}
            max={lastDay}
            required
            defaultValue={defaultDate}
          />
        </label>
        <EnvelopeSelect envelopes={envelopes} />
        <label>
          Person
          {peopleQuery.error ? (
            <span role="alert">Could not load members.</span>
          ) : peopleQuery.isLoading ? (
            <span>Loading members…</span>
          ) : isDemo ? (
            <input
              list="people"
              name="person"
              required
              maxLength={45}
              pattern=".*\S.*"
              placeholder="Choose or enter a name"
            />
          ) : (
            <select name="person" required defaultValue={people.has(userId) ? userId : ''}>
              <option value="">Choose member</option>
              {[...people].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </label>
        <label>
          Comment (optional)
          <input name="comment" type="text" placeholder="What was bought?" />
        </label>
        {isDemo && people && (
          <datalist id="people">
            {[...people].map(([id, name]) => (
              <option key={id} value={name} />
            ))}
          </datalist>
        )}

        {error && <p role="alert">{error}</p>}
        <div className="row">
          <button type="button" disabled={busy} onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button className="primary" disabled={busy || !people}>
            Save spend
          </button>
        </div>
      </form>
    </dialog>
  );
}
