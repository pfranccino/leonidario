// Media queries the viewer reacts to.

export const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');

/** Page beside the map: on desktop and on a phone lying down, where a bottom sheet would cover the whole map. */
export const sideBySideLayoutQuery = matchMedia(
  '(min-width: 960px), (orientation: landscape) and (max-height: 600px) and (min-width: 600px)',
);
