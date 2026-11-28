import { useEffect, useState } from 'react';
import usePublicList from '../usePublicList';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';

const AUTOPLAY_MS = 6000;

/**
 * The vendor's live banners (Banners module, GET /api/banners/public) as a
 * slider: images or looping silent videos with their title. Moves on its
 * own every few seconds (paused while the pointer is over it). Not shown
 * when there are no banners (feature off, switched off, none live).
 */
const BannerSlider = () => {
  const banners = usePublicList('banners');
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const count = banners?.length || 0;

  useEffect(() => {
    if (count < 2 || isPaused) return undefined;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count, isPaused]);

  if (count === 0) return null;
  const go = (step) => setIndex((current) => (current + step + count) % count);
  const active = Math.min(index, count - 1);

  return (
    <section
      className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-site-surface shadow-sm md:aspect-[16/6]"
      aria-roledescription="carousel"
      aria-label="Banners"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {banners.map((banner, position) => {
        const isActive = position === active;
        return (
          <div
            key={banner._id}
            className={`absolute inset-0 transition-opacity duration-700 ${isActive ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
            aria-hidden={!isActive}
          >
            {banner.mediaType === 'video' ? (
              // Only the visible video plays, so hidden ones cost nothing.
              <video
                src={isActive ? banner.media.url : undefined}
                className="h-full w-full object-cover"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
              />
            ) : (
              <img
                src={banner.media.url}
                alt={banner.title}
                width={banner.media.width || undefined}
                height={banner.media.height || undefined}
                loading={position === 0 ? 'eager' : 'lazy'}
                className="h-full w-full object-cover"
              />
            )}
            {banner.title && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pb-10 md:p-8 md:pb-12">
                <p className="font-site-heading text-lg font-semibold text-white md:text-2xl">{banner.title}</p>
              </div>
            )}
          </div>
        );
      })}

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous banner"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white backdrop-blur transition hover:bg-black/55"
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next banner"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white backdrop-blur transition hover:bg-black/55"
          >
            <ChevronRightIcon />
          </button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            {banners.map((banner, position) => (
              <button
                key={banner._id}
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`Show banner ${position + 1}`}
                aria-current={position === active}
                className={`h-2 rounded-full transition-all ${position === active ? 'w-6 bg-white' : 'w-2 bg-white/60 hover:bg-white/80'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default BannerSlider;
