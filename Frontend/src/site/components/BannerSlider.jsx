import { useEffect, useState } from 'react';
import usePublicList from '../usePublicList';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';

const DEFAULT_INTERVAL_SECONDS = 6;

// One banner: an image, or a looping silent video (only the visible one plays,
// so hidden ones cost nothing), with its title.
const BannerSlide = ({ banner, isActive, isFirst }) => (
  <>
    {banner.mediaType === 'video' ? (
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
        loading={isFirst ? 'eager' : 'lazy'}
        className="h-full w-full object-cover"
      />
    )}
    {banner.title && (
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pb-10 md:p-8 md:pb-12">
        <p className="font-site-heading text-lg font-semibold text-white md:text-2xl">{banner.title}</p>
      </div>
    )}
  </>
);

// props.transition 'fade' / 'zoom': the banners lie on top of each other and
// the active one fades (and, for zoom, settles from slightly larger) in.
const STACKED_CLASSES = Object.freeze({
  fade: { base: 'transition-opacity duration-700', active: 'opacity-100', inactive: 'opacity-0' },
  zoom: { base: 'transition-[opacity,transform] duration-1000 ease-out', active: 'opacity-100 scale-100', inactive: 'opacity-0 scale-110' },
});

/**
 * The vendor's live banners (Banners module, GET /api/banners/public) as a
 * slider: images or looping silent videos with their title. Moves on its
 * own (paused while the pointer is over it). Not shown when there are no
 * banners (feature off, switched off, none live).
 * props (platform owner): transition (slide | fade | zoom), interval (seconds per banner).
 */
const BannerSlider = ({ node }) => {
  const banners = usePublicList('banners');
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const count = banners?.length || 0;
  const transition = node?.props?.transition || 'slide';
  const intervalMs = (Number(node?.props?.interval) || DEFAULT_INTERVAL_SECONDS) * 1000;

  useEffect(() => {
    if (count < 2 || isPaused) return undefined;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), intervalMs);
    return () => clearInterval(timer);
  }, [count, isPaused, intervalMs]);

  if (count === 0) return null;
  const go = (step) => setIndex((current) => (current + step + count) % count);
  const active = Math.min(index, count - 1);
  const stacked = STACKED_CLASSES[transition];

  return (
    <section
      className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-site-surface shadow-sm md:aspect-[16/6]"
      aria-roledescription="carousel"
      aria-label="Banners"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {stacked ? (
        banners.map((banner, position) => {
          const isActive = position === active;
          return (
            <div
              key={banner._id}
              className={`absolute inset-0 motion-reduce:transition-none ${stacked.base} ${isActive ? stacked.active : `pointer-events-none ${stacked.inactive}`}`}
              aria-hidden={!isActive}
            >
              <BannerSlide banner={banner} isActive={isActive} isFirst={position === 0} />
            </div>
          );
        })
      ) : (
        // 'slide': the banners side by side, the row moves to the active one.
        <div
          className="flex h-full transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {banners.map((banner, position) => (
            <div key={banner._id} className="relative h-full w-full shrink-0" aria-hidden={position !== active}>
              <BannerSlide banner={banner} isActive={position === active} isFirst={position === 0} />
            </div>
          ))}
        </div>
      )}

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
