export const demoPlans = new Map();
export function plansFor(month) {
  const year = String(month).slice(0, 4);
  if (!demoPlans.has(year)) demoPlans.set(year, []);
  return demoPlans.get(year);
}
