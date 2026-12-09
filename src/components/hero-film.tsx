"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Connection = { saveData?: boolean };

/**
 * A still room with light through a lattice. The picture is always there; the
 * moving version fades in over it only where motion and data allow. In the
 * weeks of Ramadan the same room is shown at night, by lantern and moonlight.
 */
export default function HeroFilm({ night = false }: { night?: boolean }) {
  const name = night ? "hero-night" : "hero";
  const video = useRef<HTMLVideoElement | null>(null);
  const [moving, setMoving] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saving = (navigator as Navigator & { connection?: Connection }).connection?.saveData;
    setMoving(!still && !saving);
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!moving || !element) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.play().catch(() => undefined);
        } else {
          element.pause();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [moving]);

  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden ${night ? "" : "dark:brightness-[0.82]"}`}>
      <Image alt="" className="object-cover object-[50%_88%]" fill priority sizes="(min-width: 640px) 34rem, 100vw" src={`/art/${name}.webp`} unoptimized />
      {moving && (
        <video
          className={`absolute inset-0 h-full w-full object-cover object-[50%_88%] transition-opacity duration-1000 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
          disablePictureInPicture
          loop
          muted
          onPlaying={() => setReady(true)}
          playsInline
          preload="auto"
          ref={video}
          tabIndex={-1}
        >
          <source src={`/art/${name}.webm`} type="video/webm" />
          <source src={`/art/${name}.mp4`} type="video/mp4" />
        </video>
      )}
    </div>
  );
}
