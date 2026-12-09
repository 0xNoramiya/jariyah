"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Divider, Shamsa } from "@/components/ornament";
import QuranWords from "@/components/quran-words";
import { act } from "@/lib/client";
import { MAX_NOTE_LENGTH } from "@/lib/constants";
import type { ChapterName, DuaVerse } from "@/lib/qf/types";
import { chapterOf } from "@/lib/qf/structure";

interface Props {
  chapters: Record<number, ChapterName>;
  closed: boolean;
  credited: boolean;
  duas: DuaVerse[];
  finishedLabel: string | null;
  name: string;
  slug: string;
}

/** Quranic duas for the deceased. Every reading ends here; anyone may come here without reading. */
export default function DuaScreen({ chapters, closed, credited, duas, finishedLabel, name, slug }: Props) {
  const t = useTranslations();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [made, setMade] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [noteSent, setNoteSent] = useState(false);

  const play = (verse: DuaVerse) => {
    const element = audio.current;
    if (!element || !verse.audio) {
      return;
    }

    if (playingKey === verse.key) {
      element.pause();
      setPlayingKey(null);
      return;
    }

    element.src = verse.audio;
    setPlayingKey(verse.key);
    element.play().catch(() => setPlayingKey(null));
  };

  const makeDua = async () => {
    setBusy(true);
    const result = await act(slug, { action: "dua" });
    setBusy(false);
    if (result.ok) {
      setMade(true);
    }
  };

  const sendNote = async () => {
    if (!note.trim()) {
      return;
    }

    setBusy(true);
    const result = await act(slug, { action: "note", body: note });
    setBusy(false);
    if (result.ok) {
      setNoteSent(true);
      setNote("");
    }
  };

  return (
    <main className="mx-auto w-full max-w-page px-5 pb-4 pt-5">
      <Link className="btn-quiet -ms-3 min-h-[2.75rem] text-sm" href={`/m/${slug}`}>
        <span aria-hidden className="rtl:-scale-x-100">
          ←
        </span>
        {t("dua.back")}
      </Link>

      <header className="mt-6 animate-rise text-center">
        {finishedLabel && (
          <p className="mx-auto mb-5 max-w-[30ch] font-serif text-lg leading-snug text-ink/80">
            {t("dua.afterReading", { part: finishedLabel })}
          </p>
        )}
        <h1 className="font-serif text-[1.85rem] leading-tight">{t("dua.title", { name })}</h1>
        <p className="mt-2 text-ink/65">{t("dua.lead")}</p>
        {credited && <p className="mt-3 text-[0.82rem] text-sage">{t("dua.credited")}</p>}
        <Divider className="mt-6" />
      </header>

      <audio onEnded={() => setPlayingKey(null)} preload="none" ref={audio} />

      <ol className="mt-8 flex flex-col gap-4">
        {duas.length === 0 && <li className="card px-5 py-5 text-center text-ink/70">{t("dua.empty")}</li>}
        {duas.map((verse, index) => {
          const chapter = chapters[chapterOf(verse.key)];
          return (
            <li className="card animate-rise px-5 py-6" key={verse.key} style={{ animationDelay: `${120 + index * 90}ms` }}>
              <QuranWords
                className="text-center text-[1.9rem] leading-[2.2] text-ink"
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

      <details className="mt-4 rounded-2xl border border-rule px-5 py-4 text-[0.92rem] text-ink/70">
        <summary className="cursor-pointer select-none text-ink/80">{t("dua.wording")}</summary>
        <p className="mt-3 leading-relaxed">{t("dua.wordingBody")}</p>
        <p className="mt-3 font-naskh text-xl leading-loose text-ink" dir="rtl" lang="ar">
          اللَّهُمَّ أَوْصِلْ مِثْلَ ثَوَابِ مَا قَرَأْتُهُ إِلَى {name}
        </p>
        <p className="mt-1 leading-relaxed">{t("dua.wordingTranslation", { name })}</p>
      </details>

      {!closed && (
        <section className="mt-8 text-center">
          {made ? (
            <div aria-live="polite">
              <Shamsa className="mx-auto mb-4 animate-settle" size={88} />
              <p className="animate-fade font-serif text-lg text-ink/85 [animation-delay:250ms]">{t("dua.thanks")}</p>
            </div>
          ) : (
            <button className="btn-ink w-full" disabled={busy} onClick={makeDua} type="button">
              {t("dua.made")}
            </button>
          )}
        </section>
      )}

      {!closed && (
        <section className="mt-10">
          {noteSent ? (
            <p aria-live="polite" className="card animate-fade px-5 py-4 text-center text-ink/75">
              {t("dua.noteSent")}
            </p>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                sendNote();
              }}
            >
              <label className="label" htmlFor="family-note">
                {t("dua.noteLabel")}
              </label>
              <textarea
                className="field min-h-[6.5rem] py-3 leading-relaxed"
                id="family-note"
                maxLength={MAX_NOTE_LENGTH}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t("dua.notePh")}
                value={note}
              />
              <p className="hint">{t("dua.noteHint")}</p>
              {note.trim() && (
                <button className="btn-line mt-3 w-full" disabled={busy} type="submit">
                  {t("dua.noteSend")}
                </button>
              )}
            </form>
          )}
        </section>
      )}

      <div className="mt-10">
        <Link className="btn-line w-full" href={`/m/${slug}`}>
          {t("dua.back")}
        </Link>
      </div>
    </main>
  );
}
