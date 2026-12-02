import { useEffect, useState } from 'react';

const SCROLLED_AFTER_PX = 8;

/**
 * true once the page is scrolled down a little. Listens only when `enabled`
 * (one passive listener, at most one update per animation frame).
 */
const useScrolled = (enabled) => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      setIsScrolled(window.scrollY > SCROLLED_AFTER_PX);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Already scrolled when the page opens (e.g. a link to a section).
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [enabled]);

  return enabled && isScrolled;
};

export default useScrolled;
