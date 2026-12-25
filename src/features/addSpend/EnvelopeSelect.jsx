import React from 'react';

export default function EnvelopeSelect({ envelopes, value }) {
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

export function selectedEnvelope(envelopes, data) {
  return [...(envelopes?.keys() ?? [])].find((id) => String(id) === data.get('envelope')) ?? null;
}
