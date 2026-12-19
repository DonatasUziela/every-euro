import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { monthKey, localDate } from './lib/utils.js';
import { DataProvider } from './src/api/queries.jsx';
import BudgetPage from './pages/budget/BudgetPage.jsx';
import SpendPage from './pages/spend/SpendPage.jsx';
import CategoriesPage from './pages/categories/CategoriesPage.jsx';

function App() {
  const [route,setRoute] = useState(location.hash || '#budget');
  const [selectedMonth, setMonth] = useState(() => monthKey(localDate()));
  useEffect(()=>{const onHash = ()=>{setRoute(location.hash || '#budget');}; window.addEventListener('hashchange',onHash);return ()=>window.removeEventListener('hashchange',onHash);},[]);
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
      <main id="page">{active==='#spend'?<SpendPage />:active==='#categories'?<CategoriesPage />:<BudgetPage selectedMonth={selectedMonth} setMonth={setMonth} />}</main>
      <footer>Demo budget · Changes reset when you refresh.</footer>
    </>
  );
}
createRoot(document.getElementById('root')).render(<DataProvider><App /></DataProvider>);
