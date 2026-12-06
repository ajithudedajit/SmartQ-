import { useState } from 'react';

const poster = '/design-assets/smartq-window-birds.webp';

export default function HeroArtwork() {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative flex h-[200px] w-full items-center justify-center overflow-hidden sm:h-[300px] lg:h-[382px] lg:justify-end">
      {playing ? (
        <video
          aria-label="SmartQ dashboard animation"
          src="/videos/smartq-window-birds.mp4?v=5"
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="max-h-full max-w-full rounded-xl object-contain"
        />
      ) : (
        <img src={poster} alt="" decoding="async" className="max-h-full max-w-full rounded-xl object-contain" />
      )}
      <button
        type="button"
        onClick={() => setPlaying(value => !value)}
        className="absolute bottom-2 right-2 rounded-lg border border-white/30 bg-black/75 px-3 py-1.5 text-xs text-white focus-visible:outline-2"
      >
        {playing ? 'Stop animation' : 'Play animation'}
      </button>
    </div>
  );
}
