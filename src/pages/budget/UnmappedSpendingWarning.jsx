import React from 'react';
import { routes } from '../../features/routing.ts';
import { money, sum } from '../../lib/utils.js';

export default function UnmappedSpendingWarning({ expenses, onAddEnvelope, busy }) {
  const unmapped = expenses.filter((expense) => expense.envelopeId == null);
  if (!unmapped.length) return null;

  return (
    <section className="panel line" style={{ margin: '16px 0', borderColor: '#d98b42' }}>
      <strong>Spending without an envelope · {money(sum(unmapped.map((e) => e.amount)))}</strong>
      <p>
        {unmapped.length} {unmapped.length === 1 ? 'transaction is' : 'transactions are'} unassigned
        this month.{' '}
        {onAddEnvelope
          ? 'Edit the spending to assign an envelope, or create a new envelope first.'
          : 'Create a budget and an envelope, then edit the spending to assign it.'}
      </p>
      {onAddEnvelope && <small>This spending is included in the monthly total.</small>}
      <div className="month-controls" style={{ marginTop: 12 }}>
        <a className="soft" href={routes.unassigned}>
          Review unassigned spending
        </a>
        {onAddEnvelope && (
          <button className="soft" disabled={busy} onClick={onAddEnvelope}>
            + Add envelope
          </button>
        )}
      </div>
    </section>
  );
}
