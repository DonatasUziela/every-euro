import React, { useEffect, useRef, useState } from 'react';
import { routes, navigateToYear } from '../../features/routing.ts';
import { useBudgets } from '../../api/budget/index.js';
import { useExpenses } from '../../api/expenses/index.js';
import {
  useYearlyPlans,
  useSaveYearlyPlan,
  useDeleteYearlyPlan,
} from '../../api/yearlyPlan/index.js';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';
import { cents, money } from '../../lib/utils.js';
import { planTotals } from '../../lib/yearlyPlans.js';
import './yearly.css';

export default function YearlyPlansPage({ year }) {
  const [editing, setEditing] = useState(null);
  const budgets = useBudgets();
  const expenses = useExpenses();
  const yearlyPlans = useYearlyPlans();
  if (budgets.error || expenses.error || yearlyPlans.error)
    return <p role="alert">Could not load yearly plans.</p>;
  if (budgets.isLoading || expenses.isLoading || yearlyPlans.isLoading) return <p>Loading…</p>;
  const plans = yearlyPlans.data
    .filter((p) => p.year === year)
    .sort((a, b) => a.name.localeCompare(b.name));
  const totals = planTotals(budgets.data, expenses.data, plans, year);
  return (
    <>
      <PageTitle
        actions={
          <div className="month-controls">
            <button
              aria-label="Previous year"
              disabled={year <= 1}
              onClick={() => navigateToYear(year - 1)}
            >
              ‹
            </button>
            <button
              aria-label="Next year"
              disabled={year >= 9999}
              onClick={() => navigateToYear(year + 1)}
            >
              ›
            </button>
            <button className="primary" onClick={() => setEditing({})}>
              + Add yearly plan
            </button>
          </div>
        }
      >
        Yearly plans · {year}
      </PageTitle>
      <p>
        Link a plan when adding or editing an envelope in{' '}
        <a className="soft" href={routes.budget}>
          Budget
        </a>
        .
      </p>
      <section className="panel">
        {!plans.length && (
          <div className="line">
            No yearly plans for {year}. You can create one before setting up a monthly budget.
          </div>
        )}
        {plans.map((plan) => {
          const { allocated, spent, months } = totals.get(plan.id);
          const remaining = plan.initial + allocated - spent;
          return (
            <article className="line" key={plan.id}>
              <div className="row">
                <div>
                  <h2>{plan.name}</h2>
                  <small>
                    {months
                      ? months + (months === 1 ? ' linked month' : ' linked months')
                      : 'No linked months'}
                  </small>
                </div>
                <button
                  className="soft"
                  aria-label={'Edit ' + plan.name}
                  onClick={() => setEditing(plan)}
                >
                  Edit
                </button>
              </div>
              {plan.description && <p className="description">{plan.description}</p>}
              <div className="plan-totals">
                <div>
                  <small>Yearly target</small>
                  {money(plan.target)}
                </div>
                <div>
                  <small>Initial savings</small>
                  {money(plan.initial)}
                </div>
                <div>
                  <small>Allocated</small>
                  {money(allocated)}
                </div>
                <div>
                  <small>Spent</small>
                  {money(spent)}
                </div>
                <div>
                  <small>Year-end balance</small>
                  <strong className={remaining < 0 ? 'over' : undefined}>{money(remaining)}</strong>
                </div>
              </div>
              <div className="track" aria-hidden="true">
                <i
                  style={{
                    width: (plan.target ? Math.min(100, (allocated / plan.target) * 100) : 0) + '%',
                  }}
                />
              </div>
            </article>
          );
        })}
      </section>
      {plans.length > 0 && (
        <p>
          <small>
            The bar shows allocations toward the target. Year-end balance includes initial savings
            and all linked months, including future budgets, less recorded spending.
          </small>
        </p>
      )}
      {editing && (
        <PlanEditor
          plan={editing}
          plans={plans}
          year={year}
          months={totals.get(editing.id)?.months ?? 0}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function PlanEditor({ plan, plans, year, months, onClose }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const savePlan = useSaveYearlyPlan();
  const deletePlan = useDeleteYearlyPlan();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(action, fields) {
    setBusy(true);
    try {
      await (action === 'saveYearlyPlan' ? savePlan : deletePlan).mutateAsync([
        plan.id,
        year,
        fields,
      ]);
      onClose();
    } catch (err) {
      setError(
        err.code === '23505'
          ? 'A plan with that name already exists.'
          : 'Could not save your changes. Try again.',
      );
      setBusy(false);
    }
  }
  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get('name').trim();
    if (plans.some((p) => p.id !== plan.id && p.name.toLowerCase() === name.toLowerCase()))
      return setError('A plan with that name already exists.');
    submit('saveYearlyPlan', {
      name,
      description: data.get('description').trim() || null,
      target: cents(data.get('target')),
      initial: cents(data.get('initial')),
    });
  }
  function remove() {
    const detail = months
      ? ' This unlinks ' +
        months +
        (months === 1 ? ' monthly envelope.' : ' monthly envelopes.') +
        ' Allocations and spending will stay in their months.'
      : '';
    if (confirm('Delete “' + plan.name + '” and its initial savings from ' + year + '?' + detail))
      submit('deleteYearlyPlan');
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => (busy ? event.preventDefault() : onClose())}
      aria-labelledby="plan-heading"
    >
      <form onSubmit={save}>
        <h2 id="plan-heading">
          {plan.id ? 'Edit' : 'Add'} yearly plan · {year}
        </h2>
        <label>
          Plan name
          <input
            name="name"
            required
            maxLength={45}
            pattern=".*\S.*"
            defaultValue={plan.name ?? ''}
          />
        </label>
        <label>
          Description (optional)
          <textarea name="description" rows={3} defaultValue={plan.description ?? ''} />
        </label>
        <label>
          Yearly target (€)
          <input
            name="target"
            type="number"
            step=".01"
            min={0}
            max={999999999}
            required
            defaultValue={plan.id ? plan.target / 100 : ''}
          />
        </label>
        <label>
          Initial savings (€)
          <input
            name="initial"
            type="number"
            step=".01"
            min={0}
            max={999999999}
            required
            defaultValue={(plan.initial ?? 0) / 100}
          />
        </label>
        <small>
          New monthly allocations default to 1/12 of the target. Existing envelope names and
          allocations stay unchanged.
        </small>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save
          </button>
        </div>
        {plan.id && (
          <button type="button" className="danger" disabled={busy} onClick={remove}>
            Delete yearly plan
          </button>
        )}
      </form>
    </dialog>
  );
}
