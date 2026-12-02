import { useEffect, useState } from 'react';
import usePublicList from '../usePublicList';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';

const ROTATE_MS = 5000;
// mode 'scroll': seconds the moving line takes per announcement.
const SCROLL_SECONDS_PER_ITEM = 10;

// One announcement: its title and its rich text (already sanitised by the
// backend, Backend/utils/richText.js).
const AnnouncementText = ({ announcement }) => (
  <>
    <strong className="font-semibold">{announcement.title}</strong>
    {announcement.content && (
      <span
        className="min-w-0 opacity-90 [&_a]:underline [&_p]:inline"
        dangerouslySetInnerHTML={{ __html: announcement.content }}
      />
    )}
  </>
);

// mode 'scroll': every announcement in one line moving left (paused while the
// pointer is over it). The line is written twice so it loops without a gap.
const ScrollingLine = ({ announcements }) => {
  const line = (copy) =>
    announcements.map((announcement) => (
      <span key={`${copy}-${announcement._id}`} className="flex shrink-0 items-baseline gap-x-2 pr-12">
        <AnnouncementText announcement={announcement} />
      </span>
    ));
  return (
    <div className="overflow-hidden py-2 text-sm">
      <div
        className="site-marquee flex w-max"
        style={{ '--marquee-duration': `${Math.max(announcements.length, 2) * SCROLL_SECONDS_PER_ITEM}s` }}
      >
        {line('a')}
        <span aria-hidden="true" className="flex">
          {line('b')}
        </span>
      </div>
    </div>
  );
};

/**
 * A thin bar with the vendor's live announcements (Announcements module,
 * GET /api/announcements/public). Not shown when there are none.
 * props.mode (platform owner): rotate (one at a time, fading in) | scroll (a moving line).
 */
const AnnouncementBar = ({ node }) => {
  const announcements = usePublicList('announcements');
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const count = announcements?.length || 0;
  const isScroll = node?.props?.mode === 'scroll';

  useEffect(() => {
    if (isScroll || count < 2 || isPaused) return undefined;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), ROTATE_MS);
    return () => clearInterval(timer);
  }, [count, isPaused, isScroll]);

  if (count === 0) return null;

  if (isScroll) {
    return (
      <div className="w-full bg-site-primary text-site-on-primary" role="region" aria-label="Announcements">
        <ScrollingLine announcements={announcements} />
      </div>
    );
  }

  const position = Math.min(index, count - 1);
  const go = (step) => setIndex((current) => (current + step + count) % count);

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
        {/* Keyed by position: each new announcement fades in. */}
        <div
          key={position}
          className="site-swap flex min-w-0 flex-1 flex-wrap items-baseline justify-center gap-x-2 text-center"
          aria-live="polite"
        >
          <AnnouncementText announcement={announcements[position]} />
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
