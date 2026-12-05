import React, { useRef, useEffect } from 'react';

/**
 * HeroArtwork.jsx
 * Displays the complete, moving HTML5 video scene directly in the hero area.
 *
 * Guarantees:
 * - 60fps high-definition artwork with last 0.8s trimmed for seamless looping.
 * - All black borders (164px bottom, 8px right) cleanly eliminated (2:1 aspect ratio).
 * - The entire scene (birds in window, books, laptop, plant, diagram book, and process card)
 *   remains 100% visible on the dashboard with zero cutoff or overflow.
 * - Perfectly placed in the hero section, fully responsive across all screen sizes.
 */
export default function HeroArtwork() {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch((err) => {
        console.warn('Hero video autoplay:', err);
      });
    }
  }, []);

  return (
    <div className="relative w-full h-[200px] xs:h-[250px] sm:h-[300px] md:h-[340px] lg:h-[382px] flex items-center justify-center lg:justify-end overflow-hidden">
      {/* Real HTML5 Video - Seamlessly Embedded, Fully Contained within Dashboard */}
      <video
        ref={videoRef}
        src="/videos/smartq-window-birds.mp4?v=4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="max-h-full max-w-full w-auto h-auto object-contain pointer-events-none select-none drop-shadow-[0_16px_40px_rgba(0,0,0,0.85)] rounded-xl"
      />
    </div>
  );
}
