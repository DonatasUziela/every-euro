import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { monthKey, localDate } from './lib/utils.js';
import { DataProvider, useBudgets, useExpenses, useCategories, usePeople } from './src/api/queries.jsx';
import BudgetPage from './pages/budget/BudgetPage.jsx';
import EnvelopeEditor from './pages/budget/EnvelopeEditor.jsx';
import SpendPage from './pages/spend/SpendPage.jsx';
import CategoriesPage from './pages/categories/CategoriesPage.jsx';

const currentMonth = monthKey(localDate());

function App() {
  const [route,setRoute] = useState(location.hash || '#budget');
  const [selectedMonth,setMonth] = useState(currentMonth);
  const [editing,setEditing] = useState(null);
  const budgetQuery = useBudgets();
  const expenseQuery = useExpenses();
  const categoryQuery = useCategories();
  const peopleQuery = usePeople();
  useEffect(()=>{const onHash = ()=>{setEditing(null);setRoute(location.hash || '#budget');}; window.addEventListener('hashchange',onHash);return ()=>window.removeEventListener('hashchange',onHash);},[]);
  const { data: budgets, refresh, isLoading, error } = budgetQuery;
  const { data: expenses } = expenseQuery;
  const { data: categories } = categoryQuery;
  const { data: people } = peopleQuery;
  if (isLoading) return <main>Loading…</main>;
  if (error) return <main>Could not load the demo data.</main>;
  const plan = budgets.get(selectedMonth);
  const monthly = expenses.filter(e => monthKey(e.date) === selectedMonth);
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
      <main id="page">{active==='#spend'?<SpendPage expenses={expenses} categories={categories} people={people} refresh={refresh} />:active==='#categories'?<CategoriesPage categories={categories} refresh={refresh} />:<BudgetPage selectedMonth={selectedMonth} setMonth={setMonth} plan={plan} monthly={monthly} budgets={budgets} categories={categories} setEditing={setEditing} refresh={refresh} />}</main>
      <footer>Demo budget · Changes reset when you refresh.</footer>
      {editing && plan && <EnvelopeEditor key={editing.id ?? 'new'} id={editing.id} plan={plan} categories={categories} onClose={()=>setEditing(null)} onChange={refresh} />}
    </>
  );
}
createRoot(document.getElementById('root')).render(<DataProvider><App /></DataProvider>);
