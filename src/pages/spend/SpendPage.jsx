import React, { useState } from 'react';
import { localDate, monthKey, monthLabel, adjacentMonth, cents, money } from '../../lib/utils.js';
import { useExpenses, useBudgets, usePeople, useMutations } from '../../api/queries.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

function EnvelopeSelect({ envelopes, value }) {
  const options = [...(envelopes?.values() ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <label>
      Envelope (optional)
      <select name="envelope" defaultValue={value ?? ''}>
        <option value="">Unassigned</option>
        {options.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function selectedEnvelope(envelopes, data) {
  return [...(envelopes?.keys() ?? [])].find((id) => String(id) === data.get('envelope')) ?? null;
}

export default function SpendPage({ selectedMonth, setMonth, initialEnvelopeFilter = 'all' }) {
  const defaultDate = monthKey(localDate()) === selectedMonth ? localDate() : selectedMonth;
  const [date, setDate] = useState(defaultDate);
  const { mutate, isDemo, userId } = useMutations();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [editingId, setEditingId] = useState(null),
    [envelopeFilter, setEnvelopeFilter] = useState(initialEnvelopeFilter),
    [memberFilter, setMemberFilter] = useState('all');
  const expenseQuery = useExpenses();
  const budgetQuery = useBudgets();
  const peopleQuery = usePeople();
  const queries = [expenseQuery, budgetQuery, peopleQuery];
  if (queries.some((query) => query.error)) return <p>Could not load data.</p>;
  if (queries.some((query) => query.isLoading)) return <p>Loading…</p>;
  const { data: expenses } = expenseQuery;
  const { data: budgets } = budgetQuery;
  const { data: people } = peopleQuery;
  const envelopesFor = (day) => budgets.get(monthKey(day))?.envelopes;
  const envelopes = budgets.get(selectedMonth)?.envelopes;
  const sortedEnvelopes = [...(envelopes?.values() ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const [year, monthNumber] = selectedMonth.split('-').map(Number);
  const lastDay = localDate(new Date(year, monthNumber, 0));
  const filteredExpenses = expenses.filter((expense) => {
    if (monthKey(expense.date) !== selectedMonth) return false;
    if (memberFilter !== 'all' && `member:${expense.personId}` !== memberFilter) return false;
    if (envelopeFilter === 'all') return true;
    if (envelopeFilter === 'unassigned') return expense.envelopeId == null;
    return String(expense.envelopeId) === envelopeFilter;
  });
  const total = filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  return (
    <>
      <PageTitle
        actions={
          <div className="month-controls" aria-label="Month navigation">
            <button
              aria-label="Previous month"
              onClick={() => setMonth(adjacentMonth(selectedMonth, -1))}
            >
              ‹
            </button>
            <button
              aria-label="Next month"
              onClick={() => setMonth(adjacentMonth(selectedMonth, 1))}
            >
              ›
            </button>
          </div>
        }
      >
        Spend · {monthLabel(selectedMonth)}
      </PageTitle>
      <h2>Add spend</h2>
      <form
        className="panel"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget,
            data = new FormData(form);
          const personName = data.get('person');
          const personId = isDemo
            ? [...people].find(([, name]) => name === personName)?.[0]
            : personName;
          const day = data.get('date');
          setBusy(true);
          setError('');
          try {
            await mutate('createExpense', {
              date: day,
              envelopeId: selectedEnvelope(envelopesFor(day), data),
              personId,
              personName,
              amount: cents(data.get('amount')),
              comment: data.get('comment').trim() || null,
            });
            form.reset();
            setDate(defaultDate);
          } catch {
            setError('Could not save spending. Try again.');
          } finally {
            setBusy(false);
          }
        }}
      >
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
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <EnvelopeSelect envelopes={envelopes} />
        <label>
          Person
          {isDemo ? (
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
        {isDemo && (
          <datalist id="people">
            {[...people].map(([id, name]) => (
              <option key={id} value={name} />
            ))}
          </datalist>
        )}
        <button className="primary" disabled={busy}>
          Save spend
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
      <div className="heading row">
        <h2>Spending</h2>
        <label>
          Filter by envelope
          <select
            value={envelopeFilter}
            onChange={(event) => {
              setEnvelopeFilter(event.target.value);
              setEditingId(null);
              setError('');
            }}
          >
            <option value="all">All envelopes</option>
            <option value="unassigned">Unassigned</option>
            {sortedEnvelopes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Filter by member
          <select
            value={memberFilter}
            onChange={(event) => {
              setMemberFilter(event.target.value);
              setEditingId(null);
              setError('');
            }}
          >
            <option value="all">All members</option>
            {[...people].map(([id, name]) => (
              <option key={id} value={`member:${id}`}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <section className="panel">
        {filteredExpenses.length ? (
          filteredExpenses.map((e) => (
            <div className="line row" key={e.id}>
              {editingId === e.id ? (
                <form
                  style={{ flex: 1 }}
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    setBusy(true);
                    setError('');
                    try {
                      await mutate('updateExpense', e.id, {
                        envelopeId: selectedEnvelope(envelopesFor(e.date), data),
                        amount: cents(data.get('amount')),
                        comment: data.get('comment').trim() || null,
                      });
                      setEditingId(null);
                    } catch {
                      setError('Could not update spending. Try again.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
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
                      defaultValue={(e.amount / 100).toFixed(2)}
                    />
                  </label>
                  <EnvelopeSelect envelopes={envelopesFor(e.date)} value={e.envelopeId} />
                  <label>
                    Comment (optional)
                    <input name="comment" type="text" defaultValue={e.comment ?? ''} />
                  </label>
                  <div className="row">
                    <button className="primary" disabled={busy}>
                      Save
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditingId(null);
                        setError('');
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div style={{ flex: 1 }}>
                    <b>{envelopesFor(e.date)?.get(e.envelopeId)?.name ?? 'Unassigned'}</b>
                    <small>
                      <time dateTime={e.date}>{e.date}</time>
                      {' · '}
                      {people.get(e.personId)}
                    </small>
                    {e.comment && <small>{e.comment}</small>}
                  </div>
                  <b>{money(e.amount)}</b>
                  <button
                    disabled={busy}
                    onClick={() => {
                      setEditingId(e.id);
                      setError('');
                    }}
                  >
                    Edit
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      try {
                        await mutate('deleteExpense', e.id);
                      } catch {
                        setError('Could not delete spending. Try again.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          ))
        ) : (
          <div className="line">
            {expenses.length ? 'No spending matches the selected filters.' : 'No spending yet.'}
          </div>
        )}
        <div className="line row">
          <b style={{ flex: 1 }}>Total</b>
          <b>{money(total)}</b>
        </div>
      </section>
    </>
  );
}
