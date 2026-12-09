"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { useTimeZone } from "@/lib/client";
import { LOCALES, type Locale } from "@/lib/constants";

const LANGUAGE_NAMES: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  id: "Indonesia",
  ms: "Melayu",
  ur: "اردو",
};

interface Props {
  fresh: boolean;
  initialLocale: Locale;
  openCount: number;
  /** A Ramadan khatam in its month: tonight's picture is offered for a status. */
  ramadan: boolean;
  slug: string;
  /** Ready share text per language: the invitation, and the open-parts reminder. */
  texts: Record<Locale, { invite: string; open: string }>;
  url: string;
}

export default function ShareBox({ fresh, initialLocale, openCount, ramadan, slug, texts, url }: Props) {
  const t = useTranslations();
  const timeZone = useTimeZone();
  const pictureHref = `/m/${slug}/night?tz=${encodeURIComponent(timeZone)}`;
  const picture = useRef<{ file: Promise<File | null>; href: string } | null>(null);

  // The picture is fetched as soon as the button is touched, so that the phone's
  // own share sheet can open at once on the tap that follows.
  const warmPicture = () => {
    if (picture.current?.href === pictureHref) {
      return;
    }

    picture.current = {
      file: fetch(pictureHref)
        .then(async (response) =>
          response.ok ? new File([await response.blob()], "jariyah-ramadan.png", { type: "image/png" }) : null,
        )
        .catch(() => null),
      href: pictureHref,
    };
  };

  const sharePicture = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
      return;
    }

    // Without a share sheet for files, the link opens the picture to be saved by hand.
    event.preventDefault();
    warmPicture();
    const file = await picture.current?.file;
    try {
      if (file && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
    }

    window.location.assign(pictureHref);
  };

  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [kind, setKind] = useState<"invite" | "open">("invite");
  const [text, setText] = useState(texts[initialLocale].invite);
  const [copied, setCopied] = useState(false);

  const choose = (nextLocale: Locale, nextKind: "invite" | "open") => {
    setLocale(nextLocale);
    setKind(nextKind);
    setText(texts[nextLocale][nextKind]);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is visible to copy by hand */
    }
  };

  return (
    <main className="mx-auto w-full max-w-page px-5 pb-4 pt-5">
      <Link className="font-serif text-base tracking-wide text-ink/70" href="/">
        {t("app.name")}
      </Link>

      <header className="mt-10 animate-rise">
        <h1 className="font-serif text-[1.9rem] leading-tight">{fresh ? t("share.title") : t("memorial.share")}</h1>
        <p className="mt-3 leading-relaxed text-ink/75">{t("share.lead")}</p>
      </header>

      <div className="card mt-7 flex items-center gap-2 py-2 pe-2 ps-4">
        <p className="min-w-0 flex-1 truncate text-[0.95rem]" dir="ltr">
          {url.replace(/^https?:\/\//, "")}
        </p>
        <button className="btn-line min-h-[2.75rem] shrink-0 px-4 text-sm" onClick={copy} type="button">
          <span aria-live="polite">{copied ? t("share.copied") : t("share.copy")}</span>
        </button>
      </div>

      <section className="mt-8">
        <label className="label" htmlFor="share-text">
          {t("share.message")}
        </label>
        <div className="-mx-1 mb-2 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist">
          {LOCALES.map((option) => (
            <button
              aria-selected={locale === option}
              className="min-h-[2.75rem] shrink-0 rounded-full px-3.5 text-[0.85rem] text-ink/65 aria-selected:bg-ink aria-selected:text-paper"
              key={option}
              onClick={() => choose(option, kind)}
              role="tab"
              type="button"
            >
              {LANGUAGE_NAMES[option]}
            </button>
          ))}
        </div>
        <textarea
          className="field min-h-[11rem] py-3 leading-relaxed"
          dir="auto"
          id="share-text"
          onChange={(event) => setText(event.target.value)}
          value={text}
        />
        {openCount > 0 && openCount < 30 && (
          <button
            className="mt-2 text-[0.85rem] text-sage underline decoration-sage/30 underline-offset-4"
            onClick={() => choose(locale, kind === "invite" ? "open" : "invite")}
            type="button"
          >
            {kind === "invite" ? t("share.shareOpen") : t("share.message")}
          </button>
        )}
      </section>

      <div className="mt-6 flex flex-col gap-3">
        <a
          className="btn-ink"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          rel="noreferrer"
          target="_blank"
        >
          {t("share.whatsapp")}
        </a>
        {ramadan && (
          <div>
            <a
              className="btn-line w-full"
              download="jariyah-ramadan.png"
              href={pictureHref}
              onClick={sharePicture}
              onFocus={warmPicture}
              onPointerEnter={warmPicture}
              onTouchStart={warmPicture}
            >
              {t("ramadan.statusPicture")}
            </a>
            <p className="hint text-center">{t("ramadan.statusHint")}</p>
          </div>
        )}
        <Link className="btn-line" href={`/m/${slug}`}>
          {t("share.open")}
        </Link>
      </div>
    </main>
  );
}
