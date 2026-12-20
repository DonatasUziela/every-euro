import React from 'react';
import { money } from '../../lib/utils.js';

export default function UnmappedSpendingWarning({
  expenses,
  categories,
  envelopes = new Map(),
  onAddEnvelope,
  busy,
}) {
  const assigned = new Set(
    [...envelopes.values()].flatMap((envelope) => [...envelope.categoryIds]),
  );
  const unmapped = new Map();
  for (const expense of expenses) {
    if (!assigned.has(expense.category)) {
      unmapped.set(expense.category, (unmapped.get(expense.category) ?? 0) + expense.amount);
    }
  }
  if (!unmapped.size) return null;

  return (
    <section className="panel line" style={{ margin: '16px 0', borderColor: '#d98b42' }}>
      <strong>Spending outside envelopes</strong>
      <p>These categories have spending this month but are not assigned to an envelope:</p>
      <ul>
        {[...unmapped].map(([category, amount]) => (
          <li key={category ?? 'unknown'}>
            {categories.get(category) ?? '[Unknown]'}: {money(amount)}
          </li>
        ))}
      </ul>
      {onAddEnvelope && <small>This spending is included in the monthly total.</small>}
      {onAddEnvelope && (
        <button className="soft" disabled={busy} onClick={onAddEnvelope}>
          + Add envelope
        </button>
      )}
    </section>
  );
}
