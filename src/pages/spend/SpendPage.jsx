import React, { useState } from 'react';
import { localDate, cents, money } from '../../lib/utils.js';
import { useExpenses, useCategories, usePeople, useMutations } from '../../api/queries.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

export default function SpendPage() {
  const { mutate, isDemo, userId } = useMutations();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [editingId, setEditingId] = useState(null),
    [categoryFilter, setCategoryFilter] = useState('all'),
    [memberFilter, setMemberFilter] = useState('all');
  const expenseQuery = useExpenses();
  const categoryQuery = useCategories();
  const peopleQuery = usePeople();
  const queries = [expenseQuery, categoryQuery, peopleQuery];
  if (queries.some((query) => query.error)) return <p>Could not load data.</p>;
  if (queries.some((query) => query.isLoading)) return <p>Loading…</p>;
  const { data: expenses } = expenseQuery;
  const { data: categories } = categoryQuery;
  const { data: people } = peopleQuery;
  const sortedCategories = [...categories].sort(([, a], [, b]) => a.localeCompare(b));
  const filteredExpenses = expenses.filter((expense) => {
    if (memberFilter !== 'all' && `member:${expense.personId}` !== memberFilter) return false;
    if (categoryFilter === 'all') return true;
    if (categoryFilter === 'unknown') return !categories.has(expense.category);
    return `category:${expense.category}` === categoryFilter;
  });
  const total = filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  return (
    <>
      <PageTitle>Add spend</PageTitle>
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
          const category =
            [...categories.keys()].find((id) => String(id) === data.get('category')) ?? null;
          setBusy(true);
          setError('');
          try {
            await mutate('createExpense', {
              date: data.get('date') || localDate(),
              category,
              personId,
              personName,
              amount: cents(data.get('amount')),
              comment: data.get('comment').trim() || null,
            });
            form.reset();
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
          Date (optional)
          <input type="date" name="date" defaultValue={localDate()} />
        </label>
        <label>
          Category
          <select name="category" defaultValue="">
            <option value="">[Unknown]</option>
            {sortedCategories.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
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
        <h2>Recent spending</h2>
        <label>
          Filter by category
          <select
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setEditingId(null);
              setError('');
            }}
          >
            <option value="all">All categories</option>
            <option value="unknown">[Unknown]</option>
            {sortedCategories.map(([id, name]) => (
              <option key={id} value={`category:${id}`}>
                {name}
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
                    <b>{categories.get(e.category) ?? '[Unknown]'}</b>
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

