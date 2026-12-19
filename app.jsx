import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

const h = React.createElement;
const localDate = (date = new Date()) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
const monthKey = date => date.slice(0,7)+'-01';
const monthLabel = key => new Date(key+'T12:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
function adjacentMonth(key, offset) { const date = new Date(key+'T12:00:00'); date.setMonth(date.getMonth()+offset); return localDate(date); }
const money = cents => new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(cents/100);
const cents = value => Math.round(Number(value)*100);
const sum = values => values.reduce((a,b)=>a+b,0);
const field = (label, props) => h('label', null, label, h('input', props));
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
  const title = heading(h('h1',null,monthLabel(selectedMonth)),h('div',{className:'month-controls','aria-label':'Month navigation'},
    h('button',{'aria-label':'Previous month',onClick:()=>setMonth(adjacentMonth(selectedMonth,-1))},'‹'),
    h('button',{'aria-label':'Next month',onClick:()=>setMonth(adjacentMonth(selectedMonth,1))},'›'),
    h('a',{className:'primary',href:'#spend'},'+ Add spend')));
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
      return h(React.Fragment,null,title,h('section',{className:'panel line'},h('h2',null,'No budget for '+monthLabel(selectedMonth)),h('p',null,canCopy?'Copy income and envelopes from '+monthLabel(previous)+' or start with an empty budget.':'Start with an empty budget.'),h('div',{className:'month-controls'},canCopy && h('button',{className:'primary',onClick:()=>createBudget(true)},'Copy previous budget'),h('button',{className:canCopy?'soft':'primary',onClick:()=>createBudget(false)},'Start empty'))));
    }
    const planned = sum([...plan.envelopes.values()].map(e=>e.limit)), spent = sum(monthly.map(e=>e.amount));
    const assigned = new Set([...plan.envelopes.values()].flatMap(e=>[...e.categoryIds]));
    const outside = sum(monthly.filter(e=>!assigned.has(e.category)).map(e=>e.amount));
    const gap = plan.income-planned;
    return h(React.Fragment,null,title,
      h('section',{className:'hero'},...[["Total remaining",money(planned-spent)],["Planned",money(planned)],["Spent",money(spent)]].map(([label,value],i)=>h('div',{key:label},h('small',null,label),h('strong',{className:i===0?'big':undefined},value)))),
      !!outside && h('small',{className:'line'},money(outside)+' spent outside envelopes is included in the monthly total.'),
      heading(h('h2',null,'Envelopes'),h('button',{className:'soft',onClick:()=>setEditing({})},'+ Add envelope')),
      h('section',{className:'panel'},plan.envelopes.size ? [...plan.envelopes].map(([id,e])=>{
        const used = sum(monthly.filter(x=>e.categoryIds.has(x.category)).map(x=>x.amount)); const left = e.limit-used; const [tint,color] = palette[id%palette.length];
        return h('div',{className:'item',key:id,style:{'--tint':tint,'--color':left<0?'#b13c26':color}},
          h('span',{className:'icon'},h('svg',{width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6},h('rect',{x:2,y:5,width:20,height:14,rx:3}),h('path',{d:'m3 7 9 6 9-6'}))),
          h('div',null,h('b',null,e.name),h('small',null,[...categories].filter(([key])=>e.categoryIds.has(key)).map(([,name])=>name).join(' · ') || 'No categories')),
          h('div',{className:'usage'},h('small',null,money(e.limit)+' planned'),h('div',{className:'track'},h('i',{style:{width:Math.min(100,used/(e.limit||1)*100)+'%'}}))),
          h('div',{className:'balance '+(left<0?'over':'')},money(left),h('small',null,left<0?'over budget':'left')),
          h('button',{onClick:()=>setEditing({id})},'Edit'));
      }):h('div',{className:'line'},'Add your first envelope.')),
      h('div',{className:'panel line',style:{marginTop:20}},field('Monthly income (€)',{key:selectedMonth,id:'income',type:'number',inputMode:'decimal',min:0,max:999999999,step:'.01',required:true,defaultValue:plan.income/100,onInput:event=>{const el=event.currentTarget;if(el.validity.valid){plan.income=cents(el.value);refresh();} else {el.parentElement.nextElementSibling.textContent='Enter a non-negative euro amount with up to two decimal places.';el.parentElement.nextElementSibling.className='over';}}}),
        h('small',{id:'allocation',className:gap<0?'over':'','aria-live':'polite'},gap===0?'Fully allocated':money(Math.abs(gap))+(gap<0?' overallocated':' to allocate'))));
  }
  function categoryPage() { return h(React.Fragment,null,heading(h('h1',null,'Categories')),
    h('form',{className:'panel',onSubmit:event=>{event.preventDefault();const name=new FormData(event.currentTarget).get('title').trim();if([...categories.values()].some(n=>n.toLowerCase()===name.toLowerCase())) return alert('That category already exists.');categories.set(++nextId,name);event.currentTarget.reset();refresh();}},nameField('New category'),h('button',{className:'primary'},'Create category')),
    heading(h('h2',null,'All categories')),h('section',{className:'panel'},[...categories].reverse().map(([id,name])=>h('div',{className:'line',key:id},h('b',null,name))))); }
  function spendPage() { return h(React.Fragment,null,heading(h('h1',null,'Add spend')),
    h('form',{className:'panel',onSubmit:event=>{event.preventDefault();const form=event.currentTarget, data=new FormData(form), name=data.get('person').trim();let personId=[...people].find(([,existing])=>existing===name)?.[0];if(personId===undefined){personId=++nextId;people.set(personId,name);}expenses.unshift({id:++nextId,date:data.get('date')||localDate(),category:Number(data.get('category')),personId,amount:cents(data.get('amount'))});expenses.sort((a,b)=>b.date.localeCompare(a.date));form.reset();refresh();}},
      amountField('Amount','',.01),field('Date (optional)',{type:'date',name:'date',defaultValue:localDate()}),h('label',null,'Category',h('select',{name:'category',required:true,defaultValue:''},h('option',{value:''},'Choose category'),[...categories].map(([id,name])=>h('option',{key:id,value:id},name)))),
      field('Person',{list:'people',name:'person',required:true,maxLength:45,pattern:'.*\\S.*',placeholder:'Choose or enter a name'}),h('datalist',{id:'people'},[...people].map(([id,name])=>h('option',{key:id,value:name}))),h('button',{className:'primary'},'Save spend')),
      heading(h('h2',null,'Recent spending')),h('section',{className:'panel'},expenses.length?expenses.map(e=>h('div',{className:'line row',key:e.id},h('div',{style:{flex:1}},h('b',null,categories.get(e.category)),h('small',null,h('time',{dateTime:e.date},e.date),' · ',people.get(e.personId))),h('b',null,money(e.amount)),h('button',{onClick:()=>{expenses.splice(expenses.findIndex(x=>x.id===e.id),1);refresh();}},'Delete'))):h('div',{className:'line'},'No spending yet.'))); }
  const active = ['#spend','#categories'].includes(route)?route:'#budget';
  return h(React.Fragment,null,h('header',null,h('div',{className:'bar'},h('div',{className:'brand'},h('b',null,'€'),'Every Euro'),h('nav',null,...[['#budget','Budget'],['#spend','Spend'],['#categories','Categories']].map(([href,label])=>h('a',{key:href,href,'aria-current':active===href?'page':undefined},label))))),
    h('main',{id:'page'},active==='#spend'?spendPage():active==='#categories'?categoryPage():budgetPage()),h('footer',null,'Demo budget · Changes reset when you refresh.'),
    editing && plan && h(EnvelopeEditor,{key:editing.id ?? 'new',id:editing.id,plan,onClose:()=>setEditing(null),onChange:refresh}));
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
  return h('dialog',{id:'editor',ref:dialog,onCancel:onClose},h('form',{onSubmit:save},h('h2',null,current?'Edit envelope':'Add envelope'),nameField('Envelope name',current?.name),amountField('Planned',current?current.limit/100:''),
    h('fieldset',null,h('legend',null,'Categories'),[...categories].map(([key,name])=>{const owner=[...plan.envelopes.values()].find(e=>e.categoryIds.has(key)), checked=!!current && owner===current;return h('label',{key},h('input',{type:'checkbox',name:'category',value:key,defaultChecked:checked}),' ',name,!checked && owner?' · '+owner.name:'');})),
    h('small',null,'Selecting a category moves it and this month’s spending here. Create more on the Categories page.'),h('div',{className:'row'},h('button',{type:'button',onClick:onClose},'Cancel'),h('button',{className:'primary'},'Save')),
    current && h('button',{type:'button',className:'danger',onClick:()=>{if(confirm('Remove this envelope and keep its categories and spending?')){plan.envelopes.delete(id);onClose();onChange();}}},'Remove envelope')));
}
createRoot(document.getElementById('root')).render(h(App));

