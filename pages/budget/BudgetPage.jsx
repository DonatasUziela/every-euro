import React, { useState } from 'react';
import { adjacentMonth, monthLabel, money, cents, sum, monthKey } from '../../lib/utils.js';
import { nextId } from '../../src/api/demoData.js';
import { useBudgets, useExpenses, useCategories } from '../../src/api/queries.jsx';
import EnvelopeEditor from './EnvelopeEditor.jsx';
import PageTitle from '../../features/pageTitle/PageTitle.jsx';

const palette = [['#dcece5','#30846e'],['#ffebd4','#d98b42'],['#e1e9fa','#6587ce'],['#efe5fb','#996bc9'],['#f5efc9','#ba9e32']];

export default function BudgetPage({ selectedMonth, setMonth, readOnly }) {
  const [editing, setEditing] = useState(null);
  const budgetQuery = useBudgets();
  const expenseQuery = useExpenses();
  const categoryQuery = useCategories();
  const queries = [budgetQuery, expenseQuery, categoryQuery];
  if (queries.some(query => query.error)) return <p>Could not load data.</p>;
  if (queries.some(query => query.isLoading)) return <p>Loading…</p>;
  const { data: budgets, refresh } = budgetQuery;
  const { data: expenses } = expenseQuery;
  const { data: categories } = categoryQuery;
  const plan = budgets.get(selectedMonth);
  const monthly = expenses.filter(expense => monthKey(expense.date) === selectedMonth);
  function createBudget(copy) {
    if(budgets.has(selectedMonth)) return;
    const previous = copy && budgets.get(adjacentMonth(selectedMonth,-1));
    const envelopes = new Map();
    if(previous) for(const [id,e] of previous.envelopes) envelopes.set(id,{...e,id:nextId(),categoryIds:new Set(e.categoryIds)});
    budgets.set(selectedMonth,{id:nextId(),income:previous?.income ?? 0,envelopes}); refresh();
  }

    if(!plan) {
      const previous = adjacentMonth(selectedMonth,-1), canCopy = budgets.has(previous);
      return (
        <>
          <PageTitle actions={<div className="month-controls" aria-label="Month navigation"><button aria-label="Previous month" onClick={()=>setMonth(adjacentMonth(selectedMonth,-1))}>‹</button><button aria-label="Next month" onClick={()=>setMonth(adjacentMonth(selectedMonth,1))}>›</button>{!readOnly && <a className="primary" href="#spend">+ Add spend</a>}</div>}>{monthLabel(selectedMonth)}</PageTitle>
          <section className="panel line">
            <h2>{'No budget for '+monthLabel(selectedMonth)}</h2>
            <p>{canCopy?'Copy income and envelopes from '+monthLabel(previous)+' or start with an empty budget.':'Start with an empty budget.'}</p>
            {!readOnly && <div className="month-controls">
              {canCopy && <button className="primary" onClick={()=>createBudget(true)}>Copy previous budget</button>}
              <button className={canCopy?'soft':'primary'} onClick={()=>createBudget(false)}>Start empty</button>
            </div>}
          </section>
        </>
      );
    }
    const planned = sum([...plan.envelopes.values()].map(e=>e.limit)), spent = sum(monthly.map(e=>e.amount));
    const assigned = new Set([...plan.envelopes.values()].flatMap(e=>[...e.categoryIds]));
    const outside = sum(monthly.filter(e=>!assigned.has(e.category)).map(e=>e.amount));
    const gap = plan.income-planned;
    return (
      <>
        <PageTitle actions={<div className="month-controls" aria-label="Month navigation"><button aria-label="Previous month" onClick={()=>setMonth(adjacentMonth(selectedMonth,-1))}>‹</button><button aria-label="Next month" onClick={()=>setMonth(adjacentMonth(selectedMonth,1))}>›</button>{!readOnly && <a className="primary" href="#spend">+ Add spend</a>}</div>}>{monthLabel(selectedMonth)}</PageTitle>
        <section className="hero">
          {[["Total remaining",money(planned-spent)],["Planned",money(planned)],["Spent",money(spent)]].map(([label,value],i)=>(
            <div key={label}>
              <small>{label}</small>
              <strong className={i===0?'big':undefined}>{value}</strong>
            </div>
          ))}
        </section>
        {!!outside && <small className="line">{money(outside)+' spent outside envelopes is included in the monthly total.'}</small>}
        <div className="heading row">
          <h2>Envelopes</h2>
          {!readOnly && <button className="soft" onClick={()=>setEditing({})}>+ Add envelope</button>}
        </div>
        <section className="panel">
          {plan.envelopes.size ? [...plan.envelopes].map(([id,e], index)=>{
            const used = sum(monthly.filter(x=>e.categoryIds.has(x.category)).map(x=>x.amount)); const left = e.limit-used; const [tint,color] = palette[index%palette.length];
            return (
              <div className="item" key={id} style={{'--tint':tint,'--color':left<0?'#b13c26':color}}>
                <span className="icon">
                  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
                    <rect x={2} y={5} width={20} height={14} rx={3} />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                </span>
                <div>
                  <b>{e.name}</b>
                  <small>{[...categories].filter(([key])=>e.categoryIds.has(key)).map(([,name])=>name).join(' · ') || 'No categories'}</small>
                </div>
                <div className="usage">
                  <small>{money(e.limit)+' planned'}</small>
                  <div className="track"><i style={{width:Math.min(100,used/(e.limit||1)*100)+'%'}} /></div>
                </div>
                <div className={'balance '+(left<0?'over':'')}>
                  {money(left)}<small>{left<0?'over budget':'left'}</small>
                </div>
                {!readOnly && <button onClick={()=>setEditing({id})}>Edit</button>}
              </div>
            );
          }):<div className="line">Add your first envelope.</div>}
        </section>
        <div className="panel line" style={{marginTop:20}}>
          <label>
            Monthly income (€)
            <input key={selectedMonth} id="income" type="number" inputMode="decimal" min={0} max={999999999} step=".01" required readOnly={readOnly} defaultValue={plan.income/100}
              onInput={event=>{const el=event.currentTarget;if(el.validity.valid){plan.income=cents(el.value);refresh();} else {el.parentElement.nextElementSibling.textContent='Enter a non-negative euro amount with up to two decimal places.';el.parentElement.nextElementSibling.className='over';}}} />
          </label>
          <small id="allocation" className={gap<0?'over':''} aria-live="polite">{gap===0?'Fully allocated':money(Math.abs(gap))+(gap<0?' overallocated':' to allocate')}</small>
        </div>
        {editing && <EnvelopeEditor key={editing.id ?? 'new'} id={editing.id} plan={plan} categories={categories} onClose={()=>setEditing(null)} onChange={refresh} />}
      </>
    );
  }
