import React from 'react';

export default function PageTitle({ children, actions }) {
  return (
    <div className="heading row">
      <h1>{children}</h1>
      {actions}
    </div>
  );
}
