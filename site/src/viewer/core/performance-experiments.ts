// PERFORMANCE EXPERIMENT (not published): ?exp=a,b,c turns on variants so they can be measured.
export const activeExperiments = new Set(
  (new URLSearchParams(location.search).get('exp') ?? '').split(',').filter(Boolean),
);
for (const experiment of activeExperiments) document.documentElement.classList.add(`exp-${experiment}`);
