import { reducedMotionQuery } from './media-queries';

/** Plays a CSS animation class once, restarting it if it is already running. Skipped with reduced motion. */
export function replayAnimation(element: Element | null | undefined, animationClass: string): void {
  if (!element || reducedMotionQuery.matches) return;
  element.classList.remove(animationClass);
  void (element as HTMLElement).offsetWidth; // forces a reflow so the animation restarts
  element.classList.add(animationClass);
  element.addEventListener('animationend', () => element.classList.remove(animationClass), { once: true });
}
