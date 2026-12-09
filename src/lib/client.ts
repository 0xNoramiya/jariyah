"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { pageFontUrl } from "@/lib/constants";
import type { MemorialState } from "@/lib/memorial-types";

export interface ActResult {
  [key: string]: unknown;
  error?: string;
  ok: boolean;
  partNo?: number;
}

/** Sends one change to a memorial. Never throws; a network failure is `ok: false`. */
export const act = async (slug: string, body: Record<string, unknown>): Promise<ActResult> => {
  try {
    const response = await fetch(`/api/m/${slug}/act`, {
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      method: "POST",
    });
    const data = (await response.json()) as ActResult;
    return { ...data, ok: Boolean(data.ok) };
  } catch {
    return { error: "network", ok: false };
  }
};

/**
 * The memorial's state, kept live: a server-sent "change" triggers a refetch,
 * with a slow poll and a refetch on return to the tab as a safety net.
 */
export const useMemorialState = (initial: MemorialState) => {
  const [state, setState] = useState(initial);
  const slug = initial.slug;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/m/${slug}/state`, { cache: "no-store" });
      if (response.ok) {
        setState((await response.json()) as MemorialState);
      }
    } catch {
      /* offline: keep what we have */
    }
  }, [slug]);

  useEffect(() => {
    const soon = () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }

      timer.current = setTimeout(refresh, 120);
    };

    const source = new EventSource(`/api/m/${slug}/events`);
    source.addEventListener("change", soon);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        soon();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    const poll = setInterval(onVisible, 45_000);

    return () => {
      source.close();
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(poll);
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [refresh, slug]);

  return { refresh, setState, state };
};

// ---- Mushaf page fonts (QCF V2), loaded per page from Quran Foundation ----

const fontLoads = new Map<number, Promise<boolean>>();

export const pageFontFamily = (page: number): string => `qcf-p${page}`;

export const loadPageFont = (page: number): Promise<boolean> => {
  const existing = fontLoads.get(page);
  if (existing) {
    return existing;
  }

  const load = (async () => {
    try {
      const face = new FontFace(pageFontFamily(page), `url(${pageFontUrl(page)}) format("woff2")`, {
        display: "block",
      });
      document.fonts.add(await face.load());
      return true;
    } catch {
      fontLoads.delete(page);
      return false;
    }
  })();

  fontLoads.set(page, load);
  return load;
};

/** True once every listed page font is ready. Until then the QPC Hafs text is shown. */
export const usePageFonts = (pages: number[]): boolean => {
  const key = pages.join(",");
  const [ready, setReady] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const list = key ? key.split(",").map(Number) : [];
    Promise.all(list.map(loadPageFont)).then((results) => {
      if (live && results.every(Boolean)) {
        setReady(key);
      }
    });

    return () => {
      live = false;
    };
  }, [key]);

  return ready === key;
};

/**
 * The reader's time zone once the page is live. The server cannot know it, so
 * the first render uses UTC on both sides and the clock time settles after.
 */
export const useTimeZone = (): string => {
  const [timeZone, setTimeZone] = useState("UTC");
  useEffect(() => {
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  return timeZone;
};

/**
 * The present moment, for pages that count nights. The first render uses the
 * server's clock so both sides agree; the reader's own clock takes over once
 * the page is live and moves on each minute.
 */
export const useNow = (serverNow: string): Date => {
  const [now, setNow] = useState(() => new Date(serverNow));
  useEffect(() => {
    setNow(new Date());
    const tick = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(tick);
  }, []);

  return now;
};
