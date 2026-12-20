import React, { useState } from 'react';
import { useCategories, useMutations } from '../../api/queries.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

export default function CategoriesPage() {
  const categoryQuery = useCategories();
  const { mutate } = useMutations();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [editingId, setEditingId] = useState(null);
  const queries = [categoryQuery];
  if (queries.some((query) => query.error)) return <p>Could not load data.</p>;
  if (queries.some((query) => query.isLoading)) return <p>Loading…</p>;
  const { data: categories } = categoryQuery;
  return (
    <>
      <PageTitle>Categories</PageTitle>
      <form
        className="panel"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget,
            name = new FormData(form).get('title').trim();
          if ([...categories.values()].some((n) => n.toLowerCase() === name.toLowerCase())) {
            setError('That category already exists.');
            return;
          }
          setBusy(true);
          setError('');
          try {
            await mutate('createCategory', name);
            form.reset();
          } catch {
            setError('Could not save the category. Try again.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          New category
          <input name="title" required pattern=".*\S.*" maxLength={45} defaultValue="" />
        </label>
        <button className="primary" disabled={busy}>
          Create category
        </button>
      </form>
      <div className="heading row">
        <h2>All categories</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      <section className="panel">
        {[...categories].sort(([, a], [, b]) => a.localeCompare(b)).map(([id, name]) => (
          <div className="line row" key={id}>
            {editingId === id ? (
              <form
                style={{ flex: 1 }}
                onSubmit={async (event) => {
                  event.preventDefault();
                  const newName = new FormData(event.currentTarget).get('title').trim();
                  if (
                    [...categories].some(
                      ([otherId, otherName]) =>
                        otherId !== id && otherName.toLowerCase() === newName.toLowerCase(),
                    )
                  ) {
                    setError('That category already exists.');
                    return;
                  }
                  setBusy(true);
                  setError('');
                  try {
                    await mutate('updateCategory', id, newName);
                    setEditingId(null);
                  } catch {
                    setError('Could not rename the category. Try again.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label>
                  Category name
                  <input
                    name="title"
                    required
                    pattern=".*\S.*"
                    maxLength={45}
                    defaultValue={name}
                  />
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
                <b style={{ flex: 1 }}>{name}</b>
                <button
                  disabled={busy}
                  onClick={() => {
                    setEditingId(id);
                    setError('');
                  }}
                >
                  Edit
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (!confirm(`Delete ${name}? Its spending will become uncategorized.`)) return;
                    setBusy(true);
                    setError('');
                    try {
                      await mutate('deleteCategory', id);
                    } catch {
                      setError('Could not delete the category. Try again.');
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
        ))}
      </section>
    </>
  );
}
