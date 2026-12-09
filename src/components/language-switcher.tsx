"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { LOCALES, type Locale } from "@/lib/constants";

const NAMES: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
  ur: "اردو",
};

export default function LanguageSwitcher({
  current,
  label,
  largeTextLabel,
}: {
  current: Locale;
  label: string;
  largeTextLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [large, setLarge] = useState(false);

  useEffect(() => {
    setLarge(document.documentElement.dataset.large === "true");
  }, []);

  const choose = async (locale: string) => {
    await fetch("/api/locale", {
      body: JSON.stringify({ locale }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    startTransition(() => router.refresh());
  };

  const toggleLarge = () => {
    const next = !large;
    setLarge(next);
    if (next) {
      document.documentElement.dataset.large = "true";
    } else {
      delete document.documentElement.dataset.large;
    }

    try {
      localStorage.setItem("jariyah.large", next ? "1" : "0");
    } catch {
      /* private mode */
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex items-center gap-2">
        <span>{label}</span>
        <select
          aria-busy={pending}
          className="min-h-[2.75rem] rounded-lg border border-rule bg-leaf px-2 text-base text-ink"
          onChange={(event) => choose(event.target.value)}
          value={current}
        >
          {LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {NAMES[locale]}
            </option>
          ))}
        </select>
      </label>
      <button
        aria-pressed={large}
        className="min-h-[2.75rem] rounded-lg border border-rule px-3 text-ink aria-pressed:border-sage aria-pressed:bg-sage/10"
        onClick={toggleLarge}
        type="button"
      >
        {largeTextLabel}
      </button>
    </div>
  );
}
