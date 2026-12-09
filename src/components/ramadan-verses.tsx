"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import QuranWords from "@/components/quran-words";
import Sheet from "@/components/sheet";
import { chapterOf } from "@/lib/qf/structure";
import type { ChapterName, DuaVerse } from "@/lib/qf/types";

interface Props {
  chapters: Record<number, ChapterName>;
  /** In the last ten nights Surah Al-Qadr is shown as well. */
  lastTen: boolean;
  onClose: () => void;
  open: boolean;
  translationId: number | null;
}

/**
 * The verses of Ramadan, fetched from Quran Foundation when the sheet is
 * first opened. The app adds nothing to them: each is shown with its
 * translation and its place in the Quran.
 */
export default function RamadanVerses({ chapters, lastTen, onClose, open, translationId }: Props) {
  const t = useTranslations();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [verses, setVerses] = useState<DuaVerse[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const wanted = `${translationId ?? 0}:${lastTen ? 1 : 0}`;
  const loaded = useRef<string | null>(null);

  useEffect(() => {
    if (!open || loaded.current === wanted) {
      return;
    }

    let live = true;
    setFailed(false);
    const query = new URLSearchParams({ last: lastTen ? "1" : "0", ...(translationId ? { t: String(translationId) } : {}) });
    fetch(`/api/qf/ramadan?${query}`)
      .then((response) => (response.ok ? (response.json() as Promise<DuaVerse[]>) : Promise.reject(new Error("failed"))))
      .then((data) => {
        if (live) {
          loaded.current = wanted;
          setVerses(data);
        }
      })
      .catch(() => {
        if (live) {
          setFailed(true);
        }
      });

    return () => {
      live = false;
    };
  }, [lastTen, open, translationId, wanted]);

  const stop = () => {
    audio.current?.pause();
    setPlayingKey(null);
  };

  const play = (verse: DuaVerse) => {
    const element = audio.current;
    if (!element || !verse.audio) {
      return;
    }

    if (playingKey === verse.key) {
      stop();
      return;
    }

    element.src = verse.audio;
    setPlayingKey(verse.key);
    element.play().catch(() => setPlayingKey(null));
  };

  return (
    <Sheet
      closeLabel={t("app.close")}
      onClose={() => {
        stop();
        onClose();
      }}
      open={open}
      title={t("ramadan.verses")}
    >
      <audio onEnded={() => setPlayingKey(null)} preload="none" ref={audio} />

      {!verses && !failed && (
        <div className="flex flex-col gap-4" role="status">
          <span className="sr-only">{t("app.loading")}</span>
          {[0, 1].map((index) => (
            <div aria-hidden className="card flex animate-breathe flex-col items-center gap-3 px-5 py-7" key={index}>
              <span className="h-5 w-4/5 rounded bg-ink/10" />
              <span className="h-5 w-3/5 rounded bg-ink/10" />
              <span className="mt-2 h-3 w-2/3 rounded bg-ink/10" />
            </div>
          ))}
        </div>
      )}

      {(failed || verses?.length === 0) && <p className="card px-5 py-5 text-center text-ink/70">{t("ramadan.versesEmpty")}</p>}

      {verses && verses.length > 0 && (
        <ol className="flex flex-col gap-4">
          {verses.map((verse) => {
            const chapter = chapters[chapterOf(verse.key)];
            return (
              <li className="card px-5 py-6" key={verse.key}>
                <QuranWords
                  className="text-center text-[1.75rem] leading-[2.2] text-ink"
                  words={verse.words.filter((word) => !word.end)}
                />
                {verse.translation && (
                  <p className="mt-4 text-center font-serif text-[1.02rem] leading-relaxed text-ink/80">{verse.translation}</p>
                )}
                <div className="mt-4 flex items-center justify-center gap-4 text-[0.82rem] text-ink/65">
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {chapter?.simple ? `${chapter.simple} ${verse.key}` : verse.key}
                  </span>
                  {verse.audio && (
                    <button className="min-h-[2.75rem] text-sage" onClick={() => play(verse)} type="button">
                      {playingKey === verse.key ? t("reader.pause") : t("reader.play")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Sheet>
  );
}
