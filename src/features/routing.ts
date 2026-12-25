import { useEffect, useState } from 'react';
import { localDate, monthKey } from '../lib/utils.js';

export const routes = {
  budget: '#budget',
  spend: '#spend',
  unassigned: '#spend/unassigned',
  envelope: (month: string, id: string) => `#spend/${month}/${id}`,
  yearly: '#yearly',
  year: (year: number | string) => `#yearly/${String(year).padStart(4, '0')}`,
};

export function isDemoMode() {
  return new URLSearchParams(location.search).get('demo') === 'true';
}

export function navigateToYear(year: number) {
  location.hash = routes.year(year);
}

type Route = {
  page: 'budget' | 'spend' | 'yearly';
  month?: string;
  envelopeFilter?: string;
  year?: number;
};

export function parseRoute(hash: string): Route {
  const envelope = hash.match(/^#spend\/(\d{4}-(?:0[1-9]|1[0-2])-01)\/([\w-]+)$/);
  if (envelope) return { page: 'spend', month: envelope[1], envelopeFilter: envelope[2] };
  if (hash === routes.unassigned) return { page: 'spend', envelopeFilter: 'unassigned' };
  if (hash === routes.spend) return { page: 'spend' };

  const yearly = hash.match(/^#yearly(?:\/(\d{4}))?$/);
  if (yearly) return { page: 'yearly', year: Number(yearly[1]) || undefined };
  return { page: 'budget' };
}

function readRoute() {
  const hash = location.hash;
  return { hash, ...parseRoute(hash) };
}

export function useRouting() {
  const [route, setRoute] = useState(readRoute);
  const [selectedMonth, setSelectedMonth] = useState(() => route.month ?? monthKey(localDate()));

  useEffect(() => {
    function onHashChange() {
      const next = readRoute();
      if (next.month) setSelectedMonth(next.month);
      setRoute(next);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function setMonth(month: string) {
    if (route.month) location.hash = routes.spend;
    setSelectedMonth(month);
  }

  return {
    navigation: [
      { href: routes.budget, label: 'Budget' },
      { href: routes.spend, label: 'Spend' },
      { href: routes.yearly, label: 'Yearly plans' },
    ].map((link) => ({ ...link, active: link.href === routes[route.page] })),
    isYearly: route.page === 'yearly',
    isSpend: route.page === 'spend',
    pageKey: route.page === 'spend' ? `${route.hash}:${selectedMonth}` : route.hash,
    year: route.year ?? Number(selectedMonth.slice(0, 4)),
    envelopeFilter: route.envelopeFilter,
    selectedMonth,
    setMonth,
  };
}
