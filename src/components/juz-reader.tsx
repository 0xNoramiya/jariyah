"use client";

import { localeOf } from "@/lib/constants";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import MushafPage from "@/components/mushaf-page";
import QuranWords from "@/components/quran-words";
import Sheet from "@/components/sheet";
import { act, loadPageFont } from "@/lib/client";
import { isVerseInRange } from "@/lib/qf/structure";
import type { ChapterName, DuaVerse, PageData, TafsirNote } from "@/lib/qf/types";

interface Props {
  basmalah: DuaVerse | null;
  chapters: Record<number, ChapterName>;
  /** The juz to count a listen against. */
  juz: number;
  mode: "listen" | "read";
  pageFrom: number;
  pageTo: number;
  partLabel: string;
  partNo: number;
  signedIn: boolean;
  slug: string;
  startPage: number;
  translationId: number | null;
  verseFrom: string;
  verseTo: string;
}

type View = "mushaf" | "verses";

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden fill="none" height="22" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24" width="22">
    <path d={d} />
  </svg>
);

export default function JuzReader(props: Props) {
  const { juz, mode, pageFrom, pageTo, partLabel, partNo, signedIn, slug, translationId, verseFrom, verseTo } = props;
  const t = useTranslations();
  const locale = localeOf(useLocale());
  const format = useFormatter();
  const router = useRouter();

  const [page, setPage] = useState(props.startPage);
  const [view, setView] = useState<View>(mode === "listen" ? "verses" : "mushaf");
  const [pages, setPages] = useState<Record<number, PageData>>({});
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [offline, setOffline] = useState<{ done: number; state: "idle" | "saved" | "saving" }>({ done: 0, state: "idle" });
  const [waiting, setWaiting] = useState(false);
  const [tafsir, setTafsir] = useState<Record<string, TafsirNote | "loading" | "none">>({});

  const audio = useRef<HTMLAudioElement | null>(null);
  const continueOnLoad = useRef(false);
  const seconds = useRef(0);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const total = pageTo - pageFrom + 1;

  // Offered only where a service worker is in charge of this page.
  const [canKeepOffline, setCanKeepOffline] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker.ready.then(() => setCanKeepOffline(true)).catch(() => undefined);
  }, []);
  const data = pages[page];
  const inRange = useCallback((key: string) => isVerseInRange(key, verseFrom, verseTo), [verseFrom, verseTo]);
  const verses = useMemo(() => (data?.verses ?? []).filter((verse) => inRange(verse.key)), [data, inRange]);

  // ---- Loading pages (this one, and the next one ahead of time) ----

  const fetchPage = useCallback(
    async (n: number): Promise<PageData | null> => {
      try {
        const response = await fetch(`/api/qf/page/${n}${translationId ? `?t=${translationId}` : ""}`);
        return response.ok ? ((await response.json()) as PageData) : null;
      } catch {
        return null;
      }
    },
    [translationId],
  );

  useEffect(() => {
    let live = true;
    if (pages[page]) {
      return;
    }

    setFailed(false);
    fetchPage(page).then((loaded) => {
      if (!live) {
        return;
      }

      if (loaded) {
        setPages((known) => ({ ...known, [page]: loaded }));
      } else {
        setFailed(true);
      }
    });

    return () => {
      live = false;
    };
  }, [fetchPage, page, pages]);

  useEffect(() => {
    const next = page + 1;
    if (next > pageTo || pages[next]) {
      return;
    }

    let live = true;
    loadPageFont(next);
    fetchPage(next).then((loaded) => {
      if (live && loaded) {
        setPages((known) => (known[next] ? known : { ...known, [next]: loaded }));
      }
    });

    return () => {
      live = false;
    };
  }, [fetchPage, page, pageTo, pages]);

  // ---- Saving position and active reading time ----

  useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") {
        seconds.current += 1;
      }
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const save = useCallback(
    (atPage: number, lastVerse: string | null, leaving = false) => {
      if (mode !== "read") {
        return Promise.resolve();
      }

      const addSeconds = seconds.current;
      seconds.current = 0;
      return act(slug, {
        action: "progress",
        addSeconds,
        lastPage: atPage,
        lastVerse,
        // A page put away is not being read: the memorial stops counting this reader until they return.
        leaving,
        partNo,
        syncSession: signedIn,
      });
    },
    [mode, partNo, signedIn, slug],
  );

  const firstKey = verses[0]?.key ?? null;
  useEffect(() => {
    if (firstKey) {
      save(page, firstKey);
    }
  }, [firstKey, page, save]);

  // Closing the part ends "reading now" for this reader at once, instead of leaving it to time out.
  // A finished part needs no such word: it is no longer being read by anyone.
  const finished = useRef(false);
  useEffect(() => {
    if (mode !== "read") {
      return;
    }

    return () => {
      if (!finished.current) {
        act(slug, { action: "progress", addSeconds: 0, leaving: true, partNo });
      }
    };
  }, [mode, partNo, slug]);

  useEffect(() => {
    const beat = setInterval(() => save(page, null), 60_000);
    // Saved when the page is put away, and again when the reader comes back to it.
    const onVisibility = () => save(page, null, document.visibilityState === "hidden");
    const onLeave = () => save(page, null, true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onLeave);
    return () => {
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [page, save]);

  // ---- Turning pages ----

  // Which way the last page turn went, so the new page arrives from that side.
  const shownPage = useRef(page);
  shownPage.current = page;
  const turn = useRef<"next" | "prev">("next");

  const go = useCallback(
    (next: number, keepPlaying = false) => {
      if (next < pageFrom || next > pageTo) {
        return;
      }

      turn.current = next >= shownPage.current ? "next" : "prev";

      continueOnLoad.current = keepPlaying;
      if (!keepPlaying) {
        audio.current?.pause();
        setPlaying(false);
      }

      setCurrentKey(null);
      setSelectedKey(null);
      setPage(next);
      window.scrollTo({ top: 0 });
    },
    [pageFrom, pageTo],
  );

  // ---- Ayah-by-ayah recitation ----

  const playKey = useCallback(
    (key: string) => {
      const verse = verses.find((item) => item.key === key);
      const element = audio.current;
      if (!verse?.audio || !element) {
        return;
      }

      element.src = verse.audio;
      setCurrentKey(key);
      setPlaying(true);
      element.play().catch(() => setPlaying(false));
    },
    [verses],
  );

  const toggle = () => {
    const element = audio.current;
    if (!element) {
      return;
    }

    if (playing) {
      element.pause();
      setPlaying(false);
      return;
    }

    if (currentKey && element.src) {
      setPlaying(true);
      element.play().catch(() => setPlaying(false));
      return;
    }

    const start = selectedKey ?? verses[0]?.key;
    if (start) {
      playKey(start);
    }
  };

  const onEnded = () => {
    const index = verses.findIndex((verse) => verse.key === currentKey);
    const next = verses[index + 1];
    if (next) {
      playKey(next.key);
    } else if (page < pageTo) {
      go(page + 1, true);
    } else {
      setPlaying(false);
      setCurrentKey(null);
    }
  };

  // Recitation that ran off the end of a page picks up on the next one.
  useEffect(() => {
    if (continueOnLoad.current && verses.length > 0) {
      continueOnLoad.current = false;
      playKey(verses[0].key);
    }
  }, [playKey, verses]);

  useEffect(() => {
    if (view === "verses" && currentKey) {
      document.getElementById(`ayah-${currentKey}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [currentKey, view]);

  // ---- Tafsir glimpse ----

  const openTafsir = async (key: string) => {
    if (tafsir[key]) {
      setTafsir((known) => Object.fromEntries(Object.entries(known).filter(([held]) => held !== key)));
      return;
    }

    setTafsir((known) => ({ ...known, [key]: "loading" }));
    try {
      const response = await fetch(`/api/qf/tafsir/${encodeURIComponent(key)}?l=${locale}`);
      const note = response.ok ? ((await response.json()) as TafsirNote) : null;
      setTafsir((known) => ({ ...known, [key]: note ?? "none" }));
    } catch {
      setTafsir((known) => ({ ...known, [key]: "none" }));
    }
  };

  // ---- Reading without a connection ----

  const pendingKey = `jariyah.finish.${slug}.${partNo}`;

  /** Fetches every page and page font of this part, so the service worker holds them. */
  const keepOffline = async () => {
    setOffline({ done: 0, state: "saving" });
    for (let n = pageFrom; n <= pageTo; n += 1) {
      await Promise.all([fetchPage(n), loadPageFont(n)]);
      setOffline({ done: n - pageFrom + 1, state: "saving" });
    }

    try {
      // The screens themselves, and the scripts and styles they are running on.
      const loaded = performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => name.startsWith(`${location.origin}/_next/static/`));
      const assets = await caches.open("jariyah-static-v1");
      await Promise.all(loaded.map((name) => assets.add(name).catch(() => undefined)));
      await Promise.all([
        fetch(location.pathname, { headers: { Accept: "text/html" } }),
        fetch(`/m/${slug}/dua`, { headers: { Accept: "text/html" } }),
      ]);
    } catch {
      /* The pages are held; the screen itself may need one more visit online. */
    }

    setOffline({ done: total, state: "saved" });
  };

  // ---- Finishing ----

  const finish = async () => {
    setFinishing(true);
    audio.current?.pause();

    if (mode === "listen") {
      await act(slug, { action: "listen", juz });
      router.push(`/m/${slug}/dua?listened=1`);
      return;
    }

    await save(page, null);
    const result = await act(slug, {
      action: "finish",
      partNo,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });

    if (result.ok) {
      finished.current = true;
      localStorage.removeItem(pendingKey);
      router.push(`/m/${slug}/dua?finished=${partNo}${result.credited ? "&credited=1" : ""}`);
    } else if (result.error === "network") {
      // No signal: remember the finish and send it when the connection returns.
      localStorage.setItem(pendingKey, "1");
      setWaiting(true);
      setFinishing(false);
      setConfirming(false);
    } else {
      setFinishing(false);
      setConfirming(false);
      router.push(`/m/${slug}`);
    }
  };

  // A finish made offline is sent as soon as the connection is back.
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (mode !== "read") {
      return;
    }

    const retry = () => {
      if (navigator.onLine && localStorage.getItem(pendingKey)) {
        finishRef.current();
      }
    };

    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [mode, pendingKey]);

  const surahLabel = (chapter: number) =>
    props.chapters[chapter]?.simple || t("units.surah", { n: format.number(chapter) });

  const shownKey = currentKey ?? selectedKey;
  const shown = verses.find((verse) => verse.key === shownKey) ?? null;
  const isLast = page === pageTo;
  const wordsOf = (key: string) =>
    (data?.lines ?? []).flatMap((line) => line.words.filter((word) => word.key === key).map((word) => ({ ...word, page })));

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-page flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-rule bg-paper/95 px-3 py-2 backdrop-blur">
        <Link
          aria-label={t("app.back")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink/70 hover:bg-ink/5 rtl:-scale-x-100"
          href={`/m/${slug}`}
        >
          <Icon d="M15 5l-7 7 7 7" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-[1.05rem] leading-tight">{partLabel}</p>
          <p className="text-[0.75rem] text-ink/65" style={{ fontVariantNumeric: "tabular-nums" }}>
            {t("reader.page", { n: format.number(page - pageFrom + 1), total: format.number(total) })}
          </p>
        </div>
        <div className="flex shrink-0 rounded-full border border-rule p-0.5 text-[0.8rem]" role="tablist">
          {(["mushaf", "verses"] as const).map((option) => (
            <button
              aria-selected={view === option}
              className="min-h-[2.75rem] rounded-full px-3 text-ink/65 aria-selected:bg-ink aria-selected:text-paper"
              key={option}
              onClick={() => setView(option)}
              role="tab"
              type="button"
            >
              {t(`reader.${option}`)}
            </button>
          ))}
        </div>
      </header>

      <main
        className="flex-1 px-4 pb-36 pt-5"
        onTouchEnd={(event) => {
          const start = touch.current;
          touch.current = null;
          const end = event.changedTouches[0];
          if (!start || !end) {
            return;
          }

          const dx = end.clientX - start.x;
          const dy = end.clientY - start.y;
          // A mushaf turns right to left: dragging the page rightward brings the next one.
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) {
            go(dx > 0 ? page + 1 : page - 1);
          }
        }}
        onTouchStart={(event) => {
          const point = event.touches[0];
          touch.current = point ? { x: point.clientX, y: point.clientY } : null;
        }}
      >
        {failed && (
          <div className="card mt-10 px-5 py-6 text-center">
            <p className="text-ink/75">{t("reader.loadError")}</p>
            <button className="btn-line mt-4" onClick={() => setPages((known) => ({ ...known }))} type="button">
              {t("app.retry")}
            </button>
          </div>
        )}

        {!data && !failed && (
          <div aria-busy className="mt-6 flex flex-col gap-4" role="status">
            <span className="sr-only">{t("app.loading")}</span>
            {Array.from({ length: 11 }, (_, index) => (
              <div className="h-5 animate-pulse rounded bg-ink/[0.06]" key={index} />
            ))}
          </div>
        )}

        {data && view === "mushaf" && (
          <div className={turn.current === "next" ? "animate-turn-next" : "animate-turn-prev"} key={page}>
            <div className="card px-3 py-4 sm:px-5">
              <MushafPage
                basmalah={props.basmalah}
                chapters={props.chapters}
                currentKey={shownKey}
                data={data}
                inRange={inRange}
                onVerse={(key) => setSelectedKey((held) => (held === key ? null : key))}
                surahLabel={surahLabel}
              />
            </div>
            <p className="mt-2 text-center text-[0.75rem] text-ink/65" style={{ fontVariantNumeric: "tabular-nums" }}>
              {format.number(page)}
            </p>

            {shown && (
              <div className="card mt-3 animate-fade px-4 py-3.5">
                <p className="eyebrow mb-1">{t("reader.ayah", { key: shown.key })}</p>
                {shown.translation && <p className="leading-relaxed text-ink/85">{shown.translation}</p>}
                <button className="mt-2 text-[0.85rem] text-sage underline decoration-sage/30 underline-offset-4" onClick={() => playKey(shown.key)} type="button">
                  {t("reader.play")}
                </button>
              </div>
            )}
          </div>
        )}

        {data && view === "verses" && (
          <ol className="flex animate-fade flex-col gap-3" key={page}>
            {verses.map((verse) => {
              const note = tafsir[verse.key];
              return (
                <li
                  className={`card scroll-mt-24 px-4 py-4 transition-colors duration-300 ${currentKey === verse.key ? "border-sage bg-sage/[0.07]" : ""}`}
                  id={`ayah-${verse.key}`}
                  key={verse.key}
                >
                  {verse.number === 1 && (
                    <p className="mb-3 border-b border-rule pb-2 text-center font-serif text-[0.95rem] text-ink/70">
                      {surahLabel(verse.chapter)}
                    </p>
                  )}
                  <QuranWords className="text-[1.75rem] leading-[2.15] text-ink" words={wordsOf(verse.key)} />
                  {verse.translation && <p className="mt-2 leading-relaxed text-ink/80">{verse.translation}</p>}
                  <div className="mt-2 flex items-center gap-4 text-[0.82rem] text-ink/65">
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>{verse.key}</span>
                    {verse.audio && (
                      <button className="min-h-[2.75rem] text-sage" onClick={() => playKey(verse.key)} type="button">
                        {t("reader.play")}
                      </button>
                    )}
                    <button aria-expanded={Boolean(note)} className="min-h-[2.75rem] text-sage" onClick={() => openTafsir(verse.key)} type="button">
                      {t("reader.tafsir")}
                    </button>
                  </div>
                  {note && (
                    <div className="mt-2 rounded-xl bg-ink/[0.04] px-3.5 py-3 text-[0.92rem] leading-relaxed text-ink/80">
                      {note === "loading" ? (
                        t("app.loading")
                      ) : note === "none" ? (
                        t("reader.tafsirNone")
                      ) : (
                        <>
                          <p>{note.text}</p>
                          <p className="mt-2 text-[0.78rem] text-ink/65">{t("reader.tafsirFrom", { source: note.source })}</p>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {mode === "listen" && <p className="hint mt-4 text-center">{t("reader.listenHint")}</p>}

        {waiting && (
          <p className="card mt-4 px-4 py-3 text-center text-[0.9rem] text-ink/80" role="status">
            {t("reader.offlineNow")}
          </p>
        )}

        {mode === "read" && canKeepOffline && (
          <div className="mt-6 text-center">
            {offline.state === "idle" ? (
              <button className="btn-quiet text-[0.9rem]" onClick={keepOffline} type="button">
                {t("reader.offline")}
              </button>
            ) : (
              <p aria-live="polite" className="text-[0.9rem] text-ink/75 tabular-nums">
                {offline.state === "saved"
                  ? t("reader.offlineSaved")
                  : t("reader.offlineSaving", { done: format.number(offline.done), total: format.number(total) })}
              </p>
            )}
            <p className="hint">{t("reader.offlineHint")}</p>
          </div>
        )}
      </main>

      <audio onEnded={onEnded} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} preload="none" ref={audio} />

      <nav className="no-print fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-page items-center gap-2 px-3 py-2.5">
          <button
            aria-label={t("reader.prev")}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-rule text-ink/70 disabled:opacity-30 rtl:-scale-x-100"
            disabled={page <= pageFrom}
            onClick={() => go(page - 1)}
            type="button"
          >
            <Icon d="M15 5l-7 7 7 7" />
          </button>

          <button
            aria-label={playing ? t("reader.pause") : t("reader.play")}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sage/15 text-sage"
            disabled={verses.length === 0}
            onClick={toggle}
            type="button"
          >
            <Icon d={playing ? "M9 6v12M15 6v12" : "M8 5.5v13l11-6.5z"} />
          </button>

          {isLast ? (
            <button className="btn-ink min-h-[3rem] flex-1" onClick={() => setConfirming(true)} type="button">
              {mode === "listen" ? t("reader.listenDone") : t("reader.finished")}
            </button>
          ) : (
            <button className="btn-line min-h-[3rem] flex-1" onClick={() => go(page + 1)} type="button">
              {t("reader.next")}
              <span aria-hidden className="rtl:-scale-x-100">
                <Icon d="M9 5l7 7-7 7" />
              </span>
            </button>
          )}
        </div>
      </nav>

      <Sheet
        closeLabel={t("app.close")}
        onClose={() => setConfirming(false)}
        open={confirming}
        title={mode === "listen" ? t("reader.listenDone") : t("reader.finishTitle", { part: partLabel })}
      >
        <p className="text-ink/75">{mode === "listen" ? t("reader.listenHint") : t("reader.finishBody")}</p>
        <div className="mt-5 flex flex-col gap-2">
          <button className="btn-ink" disabled={finishing} onClick={finish} type="button">
            {mode === "listen" ? t("reader.listenDone") : t("reader.finishYes")}
          </button>
          <button className="btn-quiet" onClick={() => setConfirming(false)} type="button">
            {t("reader.notYet")}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
