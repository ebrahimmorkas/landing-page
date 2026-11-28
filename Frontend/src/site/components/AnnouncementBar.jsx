import { useEffect, useState } from 'react';
import usePublicList from '../usePublicList';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';

const ROTATE_MS = 5000;

/**
 * A thin bar with the vendor's live announcements (Announcements module,
 * GET /api/announcements/public), one at a time. The content is rich text
 * the backend already sanitised (Backend/utils/richText.js). Not shown when
 * there are no announcements.
 */
const AnnouncementBar = () => {
  const announcements = usePublicList('announcements');
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const count = announcements?.length || 0;

  useEffect(() => {
    if (count < 2 || isPaused) return undefined;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), ROTATE_MS);
    return () => clearInterval(timer);
  }, [count, isPaused]);

  if (count === 0) return null;
  const current = announcements[Math.min(index, count - 1)];
  const go = (step) => setIndex((position) => (position + step + count) % count);

  return (
    <div
      className="w-full bg-site-primary text-site-on-primary"
      role="region"
      aria-label="Announcements"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-sm md:px-6">
        {count > 1 && (
          <button type="button" onClick={() => go(-1)} aria-label="Previous announcement" className="rounded p-0.5 opacity-80 hover:opacity-100">
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-center gap-x-2 text-center" aria-live="polite">
          <strong className="font-semibold">{current.title}</strong>
          {current.content && (
            <div
              className="min-w-0 opacity-90 [&_a]:underline [&_p]:inline"
              dangerouslySetInnerHTML={{ __html: current.content }}
            />
          )}
        </div>
        {count > 1 && (
          <button type="button" onClick={() => go(1)} aria-label="Next announcement" className="rounded p-0.5 opacity-80 hover:opacity-100">
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default AnnouncementBar;
