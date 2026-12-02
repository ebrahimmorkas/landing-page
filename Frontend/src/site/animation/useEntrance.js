import { useCallback } from 'react';
import { ANIMATION_DURATIONS, ANIMATION_NONE, MAX_STAGGERED, STAGGER_STEP_MS } from '../siteConstants';

// Entrance animations (node.animate): the element starts hidden and gets
// data-anim-in the first time it scrolls into view, which starts its CSS
// animation (src/index.css). One IntersectionObserver for the whole page.
// An attribute, not a class: React never rewrites it on a re-render.

let observer = null;

const reveal = (element) => {
  element.setAttribute('data-anim-in', '');
};

const getObserver = () => {
  if (observer || typeof window === 'undefined' || !('IntersectionObserver' in window)) return observer;
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        // Each animation runs once.
        observer.unobserve(entry.target);
      });
    },
    // Starts a little before the bottom edge; threshold 0 so very tall sections work too.
    { rootMargin: '0px 0px -8% 0px', threshold: 0 },
  );
  return observer;
};

/**
 * The ref and attributes that animate an element when it comes into view.
 *
 * @param {Object|null} animate - node.animate ({ type, speed, delay }) or null
 * @param {number} staggerIndex - Position among siblings whose parent staggers (-1 = none)
 * @returns {{ watch: Function, attrs: Object|null, style: Object|null }} - watch is a
 *   callback ref: it starts watching the element when React attaches it, and
 *   the cleanup it returns stops when React detaches it (React 19).
 */
const useEntrance = (animate, staggerIndex = -1) => {
  const type = animate && animate.type !== ANIMATION_NONE ? animate.type : null;

  const watch = useCallback(
    (element) => {
      if (!type || !element) return undefined;
      const watcher = getObserver();
      // No IntersectionObserver (very old browser): just show it.
      if (!watcher) {
        reveal(element);
        return undefined;
      }
      watcher.observe(element);
      return () => watcher.unobserve(element);
    },
    [type],
  );

  if (!type) return { watch, attrs: null, style: null };
  const stagger = staggerIndex >= 0 ? Math.min(staggerIndex, MAX_STAGGERED) * STAGGER_STEP_MS : 0;
  return {
    watch,
    attrs: { 'data-anim': type },
    style: {
      '--anim-duration': `${ANIMATION_DURATIONS[animate.speed] || ANIMATION_DURATIONS.normal}ms`,
      '--anim-delay': `${(Number(animate.delay) || 0) + stagger}ms`,
    },
  };
};

export default useEntrance;
