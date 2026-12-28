import React from 'react';
import { moneyError } from './moneyInput.js';

export default function MoneyInput({ positive = false, ...props }) {
  function validate(input) {
    if (input) input.setCustomValidity(moneyError(input.value, positive));
  }

  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      required
      ref={validate}
      onInput={(event) => validate(event.currentTarget)}
    />
  );
}
