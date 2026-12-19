import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

const localDate = (date = new Date()) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
const monthKey = date => date.slice(0,7)+'-01';
const monthLabel = key => new Date(key+'T12:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
function adjacentMonth(key, offset) { const date = new Date(key+'T12:00:00'); date.setMonth(date.getMonth()+offset); return localDate(date); }
const money = cents => new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(cents/100);
const cents = value => Math.round(Number(value)*100);
const sum = values => values.reduce((a,b)=>a+b,0);
const field = (label, props) => <label>{label}<input {...props} /></label>;
const amountField = (label, value, min = 0) => field(label+' (€)', {name:'amount',type:'number',inputMode:'decimal',min,max:999999999,step:'.01',required:true,defaultValue:value});
const nameField = (label, value = '') => field(label,{name:'title',required:true,pattern:'.*\\S.*',maxLength:45,defaultValue:value});
const heading = (title, action) => <div className="heading row">{title}{action}</div>;
const palette = [['#dcece5','#30846e'],['#ffebd4','#d98b42'],['#e1e9fa','#6587ce'],['#efe5fb','#996bc9'],['#f5efc9','#ba9e32']];
let nextId = 10;
const currentMonth = monthKey(localDate());
const categories = new Map(['Rent','Utilities','Groceries','Dining out','Fuel','Public transport','Entertainment','Savings'].map((name,id)=>[id,name]));
const people = new Map([[0,'Alex'],[1,'Sam']]);
const budgets = new Map([[currentMonth,{id:++nextId,income:260000,envelopes:new Map([
  [0,{id:++nextId,name:'Housing',limit:110000,categoryIds:new Set([0,1])}],
  [1,{id:++nextId,name:'Food',limit:55000,categoryIds:new Set([2,3])}],
  [2,{id:++nextId,name:'Transport',limit:25000,categoryIds:new Set([4,5])}],
  [3,{id:++nextId,name:'Leisure',limit:20000,categoryIds:new Set([6])}],
  [4,{id:++nextId,name:'Savings',limit:50000,categoryIds:new Set([7])}]
])}]]);
const expenses = [[3,0,3250],[2,1,18640],[4,0,7000],[6,1,4800],[0,0,90000]].map(([category,personId,amount])=>({id:++nextId,date:localDate(),category,personId,amount}));

function App() {
  const [route,setRoute] = useState(location.hash || '#budget');
  const [selectedMonth,setMonth] = useState(currentMonth);
  const [editing,setEditing] = useState(null);
  const [,setVersion] = useState(0);
  const refresh = () => setVersion(v=>v+1);
  useEffect(()=>{const onHash = ()=>{setEditing(null);setRoute(location.hash || '#budget');}; window.addEventListener('hashchange',onHash);return ()=>window.removeEventListener('hashchange',onHash);},[]);
  const plan = budgets.get(selectedMonth);
  const monthly = expenses.filter(e=>monthKey(e.date)===selectedMonth);
  const title = heading(
    <h1>{monthLabel(selectedMonth)}</h1>,
    <div className="month-controls" aria-label="Month navigation">
      <button aria-label="Previous month" onClick={()=>setMonth(adjacentMonth(selectedMonth,-1))}>‹</button>
      <button aria-label="Next month" onClick={()=>setMonth(adjacentMonth(selectedMonth,1))}>›</button>
      <a className="primary" href="#spend">+ Add spend</a>
    </div>
  );
  function createBudget(copy) {
    if(budgets.has(selectedMonth)) return;
    const previous = copy && budgets.get(adjacentMonth(selectedMonth,-1));
    const envelopes = new Map();
    if(previous) for(const [id,e] of previous.envelopes) envelopes.set(id,{...e,id:++nextId,categoryIds:new Set(e.categoryIds)});
    budgets.set(selectedMonth,{id:++nextId,income:previous?.income ?? 0,envelopes}); refresh();
  }
  function budgetPage() {
    if(!plan) {
      const previous = adjacentMonth(selectedMonth,-1), canCopy = budgets.has(previous);
      return (
        <>
          {title}
          <section className="panel line">
            <h2>{'No budget for '+monthLabel(selectedMonth)}</h2>
            <p>{canCopy?'Copy income and envelopes from '+monthLabel(previous)+' or start with an empty budget.':'Start with an empty budget.'}</p>
            <div className="month-controls">
              {canCopy && <button className="primary" onClick={()=>createBudget(true)}>Copy previous budget</button>}
              <button className={canCopy?'soft':'primary'} onClick={()=>createBudget(false)}>Start empty</button>
            </div>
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
        {title}
        <section className="hero">
          {[["Total remaining",money(planned-spent)],["Planned",money(planned)],["Spent",money(spent)]].map(([label,value],i)=>(
            <div key={label}>
              <small>{label}</small>
              <strong className={i===0?'big':undefined}>{value}</strong>
            </div>
          ))}
        </section>
        {!!outside && <small className="line">{money(outside)+' spent outside envelopes is included in the monthly total.'}</small>}
        {heading(<h2>Envelopes</h2>, <button className="soft" onClick={()=>setEditing({})}>+ Add envelope</button>)}
        <section className="panel">
          {plan.envelopes.size ? [...plan.envelopes].map(([id,e])=>{
            const used = sum(monthly.filter(x=>e.categoryIds.has(x.category)).map(x=>x.amount)); const left = e.limit-used; const [tint,color] = palette[id%palette.length];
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
                <button onClick={()=>setEditing({id})}>Edit</button>
              </div>
            );
          }):<div className="line">Add your first envelope.</div>}
        </section>
        <div className="panel line" style={{marginTop:20}}>
          {field('Monthly income (€)',{key:selectedMonth,id:'income',type:'number',inputMode:'decimal',min:0,max:999999999,step:'.01',required:true,defaultValue:plan.income/100,onInput:event=>{const el=event.currentTarget;if(el.validity.valid){plan.income=cents(el.value);refresh();} else {el.parentElement.nextElementSibling.textContent='Enter a non-negative euro amount with up to two decimal places.';el.parentElement.nextElementSibling.className='over';}}})}
          <small id="allocation" className={gap<0?'over':''} aria-live="polite">{gap===0?'Fully allocated':money(Math.abs(gap))+(gap<0?' overallocated':' to allocate')}</small>
        </div>
      </>
    );
  }
  function categoryPage() {
    return (
      <>
        {heading(<h1>Categories</h1>)}
        <form className="panel" onSubmit={event=>{event.preventDefault();const name=new FormData(event.currentTarget).get('title').trim();if([...categories.values()].some(n=>n.toLowerCase()===name.toLowerCase())) return alert('That category already exists.');categories.set(++nextId,name);event.currentTarget.reset();refresh();}}>
          {nameField('New category')}
          <button className="primary">Create category</button>
        </form>
        {heading(<h2>All categories</h2>)}
        <section className="panel">
          {[...categories].reverse().map(([id,name])=><div className="line" key={id}><b>{name}</b></div>)}
        </section>
      </>
    );
  }
  function spendPage() {
    return (
      <>
        {heading(<h1>Add spend</h1>)}
        <form className="panel" onSubmit={event=>{event.preventDefault();const form=event.currentTarget, data=new FormData(form), name=data.get('person').trim();let personId=[...people].find(([,existing])=>existing===name)?.[0];if(personId===undefined){personId=++nextId;people.set(personId,name);}expenses.unshift({id:++nextId,date:data.get('date')||localDate(),category:Number(data.get('category')),personId,amount:cents(data.get('amount'))});expenses.sort((a,b)=>b.date.localeCompare(a.date));form.reset();refresh();}}>
          {amountField('Amount','',.01)}
          {field('Date (optional)',{type:'date',name:'date',defaultValue:localDate()})}
          <label>
            Category
            <select name="category" required defaultValue="">
              <option value="">Choose category</option>
              {[...categories].map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {field('Person',{list:'people',name:'person',required:true,maxLength:45,pattern:'.*\\S.*',placeholder:'Choose or enter a name'})}
          <datalist id="people">
            {[...people].map(([id,name])=><option key={id} value={name} />)}
          </datalist>
          <button className="primary">Save spend</button>
        </form>
        {heading(<h2>Recent spending</h2>)}
        <section className="panel">
          {expenses.length?expenses.map(e=>(
            <div className="line row" key={e.id}>
              <div style={{flex:1}}>
                <b>{categories.get(e.category)}</b>
                <small><time dateTime={e.date}>{e.date}</time>{' · '}{people.get(e.personId)}</small>
              </div>
              <b>{money(e.amount)}</b>
              <button onClick={()=>{expenses.splice(expenses.findIndex(x=>x.id===e.id),1);refresh();}}>Delete</button>
            </div>
          )):<div className="line">No spending yet.</div>}
        </section>
      </>
    );
  }
  const active = ['#spend','#categories'].includes(route)?route:'#budget';
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand"><b>€</b>Every Euro</div>
          <nav>
            {[['#budget','Budget'],['#spend','Spend'],['#categories','Categories']].map(([href,label])=>(
              <a key={href} href={href} aria-current={active===href?'page':undefined}>{label}</a>
            ))}
          </nav>
        </div>
      </header>
      <main id="page">{active==='#spend'?spendPage():active==='#categories'?categoryPage():budgetPage()}</main>
      <footer>Demo budget · Changes reset when you refresh.</footer>
      {editing && plan && <EnvelopeEditor key={editing.id ?? 'new'} id={editing.id} plan={plan} onClose={()=>setEditing(null)} onChange={refresh} />}
    </>
  );
}
function EnvelopeEditor({id,plan,onClose,onChange}) {
  const dialog = useRef(null), current=plan.envelopes.get(id);
  useEffect(()=>{dialog.current.showModal();},[]);
  function save(event) {
    event.preventDefault(); const data=new FormData(event.currentTarget), name=data.get('title').trim();
    if([...plan.envelopes].some(([key,e])=>key!==id && e.name.toLowerCase()===name.toLowerCase())) return alert('That envelope already exists.');
    const selected=data.getAll('category').map(Number); if(!selected.length) return alert('Choose at least one category.');
    const key=id ?? ++nextId; for(const e of plan.envelopes.values()) for(const category of selected) e.categoryIds.delete(category);
    plan.envelopes.set(key,{id:current?.id ?? ++nextId,name,limit:cents(data.get('amount')),categoryIds:new Set(selected)});onClose();onChange();
  }
  return (
    <dialog id="editor" ref={dialog} onCancel={onClose}>
      <form onSubmit={save}>
        <h2>{current?'Edit envelope':'Add envelope'}</h2>
        {nameField('Envelope name',current?.name)}
        {amountField('Planned',current?current.limit/100:'')}
        <fieldset>
          <legend>Categories</legend>
          {[...categories].map(([key,name])=>{
            const owner=[...plan.envelopes.values()].find(e=>e.categoryIds.has(key)), checked=!!current && owner===current;
            return (
              <label key={key}>
                <input type="checkbox" name="category" value={key} defaultChecked={checked} />{' '}{name}{!checked && owner?' · '+owner.name:''}
              </label>
            );
          })}
        </fieldset>
        <small>Selecting a category moves it and this month’s spending here. Create more on the Categories page.</small>
        <div className="row">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary">Save</button>
        </div>
        {current && <button type="button" className="danger" onClick={()=>{if(confirm('Remove this envelope and keep its categories and spending?')){plan.envelopes.delete(id);onClose();onChange();}}}>Remove envelope</button>}
      </form>
    </dialog>
  );
}
createRoot(document.getElementById('root')).render(<App />);
