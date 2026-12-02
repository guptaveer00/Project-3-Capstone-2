export const exercises = [
  { id: 'bench', name: 'Bench press', start: 125, step: 5 },
  { id: 'squat', name: 'Back squat', start: 175, step: 5 },
  { id: 'deadlift', name: 'Deadlift', start: 205, step: 10 },
  { id: 'row', name: 'Barbell row', start: 95, step: 5 },
  { id: 'press', name: 'Overhead press', start: 65, step: 5 },
];

export const defaults = { low: 8, high: 10, target: 3 };

export function summarize(sets) {
  const working = sets.filter(set => !set.warmup);
  if (!working.length) return null;
  const estimate = ({ weight, reps }) => reps === 1 ? weight : weight * (1 + reps / 30);
  const best = working.reduce((leader, set) => estimate(set) > estimate(leader) ? set : leader);
  return {
    volume: working.reduce((total, { weight, reps }) => total + weight * reps, 0),
    estimatedMax: Math.round(estimate(best) * 10) / 10,
    best,
  };
}

export function recommend(session, plan) {
  const working = session?.sets.filter(set => !set.warmup) ?? [];
  if (!working.length) return { weight: null, reason: 'Log your first working sets to get a suggestion.' };
  const weight = working.find(set => set.weight > 0)?.weight;
  if (!weight) return { weight: null, reason: 'Log a working set with a weight to get a suggestion.' };
  if (working.length < plan.target) {
    return { weight, reason: `You logged ${working.length} of ${plan.target} planned working sets. Complete all planned sets before increasing.` };
  }
  const planned = working.slice(0, plan.target);
  if (planned.some(set => set.weight !== weight)) {
    return { weight, reason: 'Your planned sets used different weights. Repeat at a consistent weight to establish a baseline.' };
  }
  if (planned.every(set => set.reps >= plan.high)) {
    return { weight: Math.round((weight + plan.step) * 100) / 100, reason: `You hit ${plan.high} or more reps on all ${plan.target} planned sets. Increase by ${plan.step} lb.` };
  }
  const below = planned.filter(set => set.reps < plan.low).length;
  return { weight, reason: below
    ? `${below} of ${plan.target} planned sets fell below ${plan.low} reps. Repeat the weight and aim for ${plan.low}–${plan.high}.`
    : `You hit the minimum on every planned set. Build toward ${plan.high} reps across all ${plan.target} sets.` };
}

export function validSession({ date, sets } = {}) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date
    && Array.isArray(sets) && sets.length >= 1 && sets.length <= 20
    && sets.every(set => set && Number.isFinite(set.weight) && set.weight >= 0 && set.weight <= 2000
      && Number.isInteger(set.reps) && set.reps >= 1 && set.reps <= 100
      && typeof set.warmup === 'boolean');
}

export function validPlan(plan) {
  return plan && Number.isInteger(plan.low) && plan.low >= 1
    && Number.isInteger(plan.high) && plan.high >= plan.low && plan.high <= 30
    && Number.isInteger(plan.target) && plan.target >= 1 && plan.target <= 10
    && Number.isFinite(plan.step) && plan.step >= 0.25 && plan.step <= 50;
}
