import React, { useState } from 'react';
import AddSpendButton from '../../features/addSpend/AddSpendButton.jsx';
import { routes } from '../../features/routing.ts';
import { adjacentMonth, monthLabel, money, cents, sum, monthKey } from '../../lib/utils.js';
import {
  useBudgets,
  useCreateBudget,
  useSaveBudgetDescription,
  useSaveIncome,
  useSaveEnvelope,
  useDeleteEnvelope,
} from '../../api/budget/index.js';
import { useExpenses } from '../../api/expenses/index.js';
import { openingBalances } from '../../lib/yearlyPlans.js';
import EnvelopeEditor from './EnvelopeEditor.jsx';
import UnmappedSpendingWarning from './UnmappedSpendingWarning.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

const palette = [
  ['#dcece5', '#30846e'],
  ['#ffebd4', '#d98b42'],
  ['#e1e9fa', '#6587ce'],
  ['#efe5fb', '#996bc9'],
  ['#f5efc9', '#ba9e32'],
];

export default function BudgetPage({ selectedMonth, setMonth }) {
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const actions = {
    createBudget: useCreateBudget().mutateAsync,
    saveBudgetDescription: useSaveBudgetDescription().mutateAsync,
    saveIncome: useSaveIncome().mutateAsync,
    saveEnvelope: useSaveEnvelope().mutateAsync,
    deleteEnvelope: useDeleteEnvelope().mutateAsync,
  };
  const budgetQuery = useBudgets();
  const expenseQuery = useExpenses();
  const queries = [budgetQuery, expenseQuery];
  if (queries.some((query) => query.error)) return <p>Could not load data.</p>;
  if (queries.some((query) => query.isLoading)) return <p>Loading…</p>;
  const { data: budgets } = budgetQuery;
  const { data: expenses } = expenseQuery;
  const plan = budgets.get(selectedMonth);
  const monthly = expenses.filter((expense) => monthKey(expense.date) === selectedMonth);
  async function perform(name, ...args) {
    setBusy(true);
    setError('');
    try {
      await actions[name](args);
      return true;
    } catch {
      setError('Could not save your changes. Try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  function createBudget(copy) {
    if (budgets.has(selectedMonth)) return;
    return perform(
      'createBudget',
      selectedMonth,
      copy ? budgets.get(adjacentMonth(selectedMonth, -1)) : null,
    );
  }

  if (!plan) {
    const previous = adjacentMonth(selectedMonth, -1),
      canCopy = budgets.has(previous);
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
          {monthLabel(selectedMonth)}
        </PageTitle>
        <UnmappedSpendingWarning expenses={monthly} />
        <section className="panel line">
          <h2>{'No budget for ' + monthLabel(selectedMonth)}</h2>
          <p>
            {canCopy
              ? 'Copy income and envelopes from ' +
                monthLabel(previous) +
                ' or start with an empty budget.'
              : 'Start with an empty budget.'}
          </p>
          <div className="month-controls">
            {canCopy && (
              <button disabled={busy} className="primary" onClick={() => createBudget(true)}>
                Copy previous budget
              </button>
            )}
            <button
              disabled={busy}
              className={canCopy ? 'soft' : 'primary'}
              onClick={() => createBudget(false)}
            >
              Start empty
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
      </>
    );
  }
  const planned = sum([...plan.envelopes.values()].map((e) => e.limit)),
    spent = sum(monthly.map((e) => e.amount));
  const gap = plan.income - planned;
  const opening = openingBalances(budgets, expenses, selectedMonth, plan.yearlyPlans);
  const envelopes = [...plan.envelopes].map(([id, envelope]) => {
    const used = sum(
      monthly.filter((expense) => expense.envelopeId === id).map((expense) => expense.amount),
    );
    const carry = opening.get(envelope.yearlyPlanId) ?? 0;
    return { id, envelope, used, carry, left: carry + envelope.limit - used };
  });
  envelopes.sort(
    (a, b) => Number(b.left < 0) - Number(a.left < 0) || b.envelope.limit - a.envelope.limit,
  );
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
        {monthLabel(selectedMonth)}
      </PageTitle>
      <section className="hero">
        {[
          ['Total remaining', money(planned - spent + sum(envelopes.map((e) => e.carry)))],
          ['Planned', money(planned)],
          ['Spent', money(spent)],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i === 0 ? 'big' : undefined}>{value}</strong>
          </div>
        ))}
      </section>
      <BudgetDescription
        key={selectedMonth}
        description={plan.description}
        busy={busy}
        onSave={(value) => perform('saveBudgetDescription', plan, value)}
      />
      <UnmappedSpendingWarning
        expenses={monthly}
        onAddEnvelope={() => setEditing({})}
        busy={busy}
      />
      <div className="heading row">
        <h2>Envelopes</h2>
        <button className="soft" disabled={busy} onClick={() => setEditing({})}>
          + Add envelope
        </button>
      </div>
      <section className="panel">
        {plan.envelopes.size ? (
          envelopes.map(({ id, envelope: e, used, carry, left }, index) => {
            const [tint, color] = palette[index % palette.length];
            return (
              <div
                className="item"
                key={id}
                style={{ '--tint': tint, '--color': left < 0 ? '#b13c26' : color }}
              >
                <span className="icon">
                  <svg
                    width={22}
                    height={22}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.6}
                  >
                    <rect x={2} y={5} width={20} height={14} rx={3} />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                </span>
                <div>
                  <a
                    className="envelope-link"
                    href={routes.envelope(selectedMonth, id)}
                    aria-label={`View spending for ${e.name}`}
                  >
                    {e.name}
                  </a>
                  {e.description && <small className="description">{e.description}</small>}
                  {e.yearlyPlanId && (
                    <small>
                      <a className="yearly-link" href={routes.year(selectedMonth.slice(0, 4))}>
                        Yearly plan
                      </a>{' '}
                      · {money(carry)} opening balance
                    </small>
                  )}
                </div>
                <div className="usage">
                  <small>{money(e.limit) + ' planned'}</small>
                  {e.yearlyPlanId && <small>{money(used)} spent this month</small>}
                  <div className="track">
                    <i
                      style={{
                        width:
                          left < 0
                            ? 100
                            : Math.min(100, (used / (carry + e.limit || 1)) * 100) + '%',
                      }}
                    />
                  </div>
                </div>
                <div className={'balance ' + (left < 0 ? 'over' : '')}>
                  {money(left)}
                  <small>{left < 0 ? 'over budget' : 'left'}</small>
                </div>
                <button disabled={busy} onClick={() => setEditing({ id })}>
                  Edit
                </button>
              </div>
            );
          })
        ) : (
          <div className="line">Add your first envelope.</div>
        )}
      </section>
      <div className="panel line" style={{ marginTop: 20 }}>
        <label>
          Monthly income (€)
          <input
            key={`${selectedMonth}:${plan.income}`}
            id="income"
            type="number"
            inputMode="decimal"
            min={0}
            max={999999999}
            step=".01"
            required
            defaultValue={plan.income / 100}
            disabled={busy}
            onBlur={async (event) => {
              const el = event.currentTarget;
              if (!el.validity.valid) {
                setError('Enter a non-negative euro amount with up to two decimal places.');
                return;
              }
              const value = cents(el.value);
              if (value !== plan.income && !(await perform('saveIncome', plan, value)))
                el.value = plan.income / 100;
            }}
          />
        </label>
        <small id="allocation" className={gap < 0 ? 'over' : ''} aria-live="polite">
          {gap === 0
            ? 'Fully allocated'
            : money(Math.abs(gap)) + (gap < 0 ? ' overallocated' : ' to allocate')}
        </small>
      </div>
      {error && <p role="alert">{error}</p>}
      {editing && (
        <EnvelopeEditor
          inUse={monthly.some((e) => e.envelopeId === editing.id)}
          key={editing.id ?? 'new'}
          id={editing.id}
          plan={plan}
          month={selectedMonth}
          onClose={() => setEditing(null)}
          onSave={async (id, value) => {
            if (await perform('saveEnvelope', plan, id, value)) setEditing(null);
          }}
          onDelete={async (id) => {
            if (await perform('deleteEnvelope', plan, id)) setEditing(null);
          }}
          busy={busy}
          error={error}
        />
      )}
    </>
  );
}

function BudgetDescription({ description, busy, onSave }) {
  const [editing, setEditing] = useState(false);
  async function save(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('description').trim() || null;
    if (await onSave(value)) setEditing(false);
  }
  if (editing)
    return (
      <form className="panel budget-description" onSubmit={save}>
        <label>
          Budget description (optional)
          <textarea name="description" rows={3} defaultValue={description ?? ''} disabled={busy} />
        </label>
        <div className="row">
          <button type="button" disabled={busy} onClick={() => setEditing(false)}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    );
  return (
    <div className="budget-description">
      {description && <p className="description">{description}</p>}
      <button className="soft" disabled={busy} onClick={() => setEditing(true)}>
        {description ? 'Edit budget description' : '+ Add budget description'}
      </button>
    </div>
  );
}
