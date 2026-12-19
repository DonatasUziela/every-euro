import React from 'react';
import { nextId } from '../../src/api/demoData.js';
import { useCategories } from '../../src/api/queries.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

export default function CategoriesPage({ readOnly }) {
  const categoryQuery = useCategories();
  const queries = [categoryQuery];
  if (queries.some(query => query.error)) return <p>Could not load data.</p>;
  if (queries.some(query => query.isLoading)) return <p>Loading…</p>;
  const { data: categories, refresh } = categoryQuery;
    return (
      <>
        <PageTitle>Categories</PageTitle>
        {!readOnly && <form className="panel" onSubmit={event=>{event.preventDefault();const name=new FormData(event.currentTarget).get('title').trim();if([...categories.values()].some(n=>n.toLowerCase()===name.toLowerCase())) return alert('That category already exists.');categories.set(nextId(),name);event.currentTarget.reset();refresh();}}>
          <label>
            New category
            <input name="title" required pattern=".*\S.*" maxLength={45} defaultValue="" />
          </label>
          <button className="primary">Create category</button>
        </form>}
        <div className="heading row"><h2>All categories</h2></div>
        <section className="panel">
          {[...categories].reverse().map(([id,name])=><div className="line" key={id}><b>{name}</b></div>)}
        </section>
      </>
    );
  }
