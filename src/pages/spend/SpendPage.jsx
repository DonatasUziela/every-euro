import React, { useState } from 'react';
import MoneyInput, { parseMoney } from '../../features/MoneyInput/index.js';
import { monthKey, monthLabel, adjacentMonth, money } from '../../lib/utils.js';
import { useBudgets } from '../../api/budget/index.js';
import {
  useExpenses,
  usePeople,
  useUpdateExpense,
  useDeleteExpense,
} from '../../api/expenses/index.js';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';
import AddSpendButton from '../../features/addSpend/AddSpendButton.jsx';
import EnvelopeSelect, { selectedEnvelope } from '../../features/addSpend/EnvelopeSelect.jsx';

export default function SpendPage({ selectedMonth, setMonth, initialEnvelopeFilter = 'all' }) {
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [editingId, setEditingId] = useState(null),
    [envelopeFilter, setEnvelopeFilter] = useState(initialEnvelopeFilter),
    [memberFilter, setMemberFilter] = useState('all'),
    [sortOrder, setSortOrder] = useState('date');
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
  const filteredExpenses = expenses.filter((expense) => {
    if (monthKey(expense.date) !== selectedMonth) return false;
    if (memberFilter !== 'all' && `member:${expense.personId}` !== memberFilter) return false;
    if (envelopeFilter === 'all') return true;
    if (envelopeFilter === 'unassigned') return expense.envelopeId == null;
    return String(expense.envelopeId) === envelopeFilter;
  });
  if (sortOrder === 'amount-desc') filteredExpenses.sort((a, b) => b.amount - a.amount);
  if (sortOrder === 'amount-asc') filteredExpenses.sort((a, b) => a.amount - b.amount);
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
            <AddSpendButton selectedMonth={selectedMonth} />
          </div>
        }
      >
        Spend · {monthLabel(selectedMonth)}
      </PageTitle>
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
        <label>
          Sort by
          <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
            <option value="date">Date (newest first)</option>
            <option value="amount-desc">Amount (highest first)</option>
            <option value="amount-asc">Amount (lowest first)</option>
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
                      await updateExpense.mutateAsync([
                        e.id,
                        {
                          envelopeId: selectedEnvelope(envelopesFor(e.date), data),
                          amount: parseMoney(data.get('amount')),
                          comment: data.get('comment').trim() || null,
                        },
                      ]);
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
                    <MoneyInput positive name="amount" defaultValue={(e.amount / 100).toFixed(2)} />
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
                        await deleteExpense.mutateAsync([e.id]);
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
