// Splitting work so the browser can paint and answer taps in between.

type SchedulerWithYield = { yield?: () => Promise<void> };

/** Gives the browser a turn: it paints and handles pending taps before the code after the await goes on. */
export function yieldToBrowser(): Promise<void> {
  const scheduler = (window as Window & { scheduler?: SchedulerWithYield }).scheduler;
  return scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve));
}

/** Runs the work once the browser has painted what was just drawn: the tap gets its answer first. */
export function afterNextPaint(work: () => void): void {
  requestAnimationFrame(() => setTimeout(work));
}
