import React from 'react';
import { localDate, cents, money } from '../../lib/utils.js';
import { nextId } from '../../src/api/demoData.js';
import { useExpenses, useCategories, usePeople } from '../../src/api/queries.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

export default function SpendPage({ readOnly }) {
  const expenseQuery = useExpenses();
  const categoryQuery = useCategories();
  const peopleQuery = usePeople();
  const queries = [expenseQuery, categoryQuery, peopleQuery];
  if (queries.some(query => query.error)) return <p>Could not load data.</p>;
  if (queries.some(query => query.isLoading)) return <p>Loading…</p>;
  const { data: expenses, refresh } = expenseQuery;
  const { data: categories } = categoryQuery;
  const { data: people } = peopleQuery;
    return (
      <>
        <PageTitle>Add spend</PageTitle>
        {!readOnly && <form className="panel" onSubmit={event=>{event.preventDefault();const form=event.currentTarget, data=new FormData(form), name=data.get('person').trim();let personId=[...people].find(([,existing])=>existing===name)?.[0];if(personId===undefined){personId=nextId();people.set(personId,name);}expenses.unshift({id:nextId(),date:data.get('date')||localDate(),category:Number(data.get('category')),personId,amount:cents(data.get('amount'))});expenses.sort((a,b)=>b.date.localeCompare(a.date));form.reset();refresh();}}>
          <label>
            Amount (€)
            <input name="amount" type="number" inputMode="decimal" min={.01} max={999999999} step=".01" required defaultValue="" />
          </label>
          <label>
            Date (optional)
            <input type="date" name="date" defaultValue={localDate()} />
          </label>
          <label>
            Category
            <select name="category" required defaultValue="">
              <option value="">Choose category</option>
              {[...categories].map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>
            Person
            <input list="people" name="person" required maxLength={45} pattern=".*\S.*" placeholder="Choose or enter a name" />
          </label>
          <datalist id="people">
            {[...people].map(([id,name])=><option key={id} value={name} />)}
          </datalist>
          <button className="primary">Save spend</button>
        </form>}
        <div className="heading row"><h2>Recent spending</h2></div>
        <section className="panel">
          {expenses.length?expenses.map(e=>(
            <div className="line row" key={e.id}>
              <div style={{flex:1}}>
                <b>{categories.get(e.category)}</b>
                <small><time dateTime={e.date}>{e.date}</time>{' · '}{people.get(e.personId)}</small>
              </div>
              <b>{money(e.amount)}</b>
              {!readOnly && <button onClick={()=>{expenses.splice(expenses.findIndex(x=>x.id===e.id),1);refresh();}}>Delete</button>}
            </div>
          )):<div className="line">No spending yet.</div>}
        </section>
      </>
    );
  }
