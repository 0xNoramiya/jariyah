"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import {
  CLAIM_HOUR_CHOICES,
  DEFAULT_CLAIM_HOURS,
  LOCALES,
  MAX_NAME_LENGTH,
  MAX_REMEMBRANCE_LENGTH,
  type Locale,
} from "@/lib/constants";
import { formatGregorian, formatHijri } from "@/lib/dates";
import type { ReminderKind } from "@/lib/memorial-types";
import type { TranslationChoice } from "@/lib/qf/types";
import { addDays, FIRST_FAST_LEEWAY_DAYS, type RamadanPlan } from "@/lib/ramadan";
import { usePageTool } from "@/lib/webmcp";

const LANGUAGE_NAMES: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
  ur: "اردو",
};

const REMINDERS: readonly ReminderKind[] = ["day7", "day40", "day100", "anniversary"];
const STEPS = 3;
const MAX_ANNOUNCEMENT_LENGTH = 2000;

interface Props {
  defaultTranslations: Record<Locale, number | null>;
  hizbAvailable: boolean;
  initialLocale: Locale;
  /** The announcement can be read for the family: the server has a key for it. */
  pasteEnabled: boolean;
  /** A name and date the link arrived with. They fill the form and are checked like any other. */
  prefill: { nameArabic: string; nameLatin: string; passedOn: string };
  /** The coming Ramadan by the calculated calendar, when it is near enough to offer. */
  ramadan: RamadanPlan | null;
  /** The family came here to begin a Ramadan khatam. */
  ramadanChosen: boolean;
  today: string;
  translations: TranslationChoice[];
}

export default function CreateForm({
  defaultTranslations,
  hizbAvailable,
  initialLocale,
  pasteEnabled,
  prefill,
  ramadan,
  ramadanChosen,
  today: serverToday,
  translations,
}: Props) {
  const t = useTranslations();

  const [step, setStep] = useState(1);
  const [nameLatin, setNameLatin] = useState(prefill.nameLatin);
  const [nameArabic, setNameArabic] = useState(prefill.nameArabic);
  const [remembrance, setRemembrance] = useState("");
  const [consent, setConsent] = useState(false);
  const [today, setToday] = useState(serverToday);
  const [passedOn, setPassedOn] = useState(
    prefill.passedOn && prefill.passedOn <= serverToday ? prefill.passedOn : serverToday,
  );
  const [announcement, setAnnouncement] = useState("");
  const [pasteBusy, setPasteBusy] = useState(false);
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const [unit, setUnit] = useState<"hizb" | "juz">("juz");
  const [targetCount, setTargetCount] = useState(1);
  const [claimHours, setClaimHours] = useState<number>(DEFAULT_CLAIM_HOURS);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [translationId, setTranslationId] = useState<number>(defaultTranslations[initialLocale] ?? 0);
  const [reminders, setReminders] = useState<ReminderKind[]>([]);
  const [overRamadan, setOverRamadan] = useState(Boolean(ramadan) && ramadanChosen);
  const [firstFast, setFirstFast] = useState(ramadan?.firstFast ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The server knows the date in UTC; the family's own calendar day may already be the next one.
  useEffect(() => {
    const now = new Date();
    const local = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    setToday(local);
    setPassedOn((held) => (held === serverToday ? local : held));
  }, [serverToday]);

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(passedOn) && passedOn <= today;
  const canContinue =
    step === 1 ? Boolean(nameLatin.trim()) && consent : step === 2 ? validDate : !(ramadan && overRamadan) || Boolean(firstFast);

  /** Puts a name and date into the form. Nothing is saved: the family reads them and goes on. */
  const fill = (found: { nameArabic?: unknown; nameLatin?: unknown; passedOn?: unknown }): boolean => {
    const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, MAX_NAME_LENGTH) : "");
    const latin = text(found.nameLatin);
    const arabic = text(found.nameArabic);
    const date =
      typeof found.passedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(found.passedOn) && found.passedOn <= today
        ? found.passedOn
        : "";

    if (latin) {
      setNameLatin(latin);
    }

    if (arabic) {
      setNameArabic(arabic);
    }

    if (date) {
      setPassedOn(date);
    }

    return Boolean(latin || arabic || date);
  };

  const readAnnouncement = async () => {
    setPasteBusy(true);
    setPasteNote(null);

    try {
      const response = await fetch("/api/announcement", {
        body: JSON.stringify({ text: announcement, today }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const result = (await response.json()) as {
        nameArabic?: string | null;
        nameLatin?: string | null;
        ok: boolean;
        passedOn?: string | null;
      };

      setPasteNote(!result.ok ? t("create.pasteError") : fill(result) ? t("create.pasteDone") : t("create.pasteNothing"));
    } catch {
      setPasteNote(t("create.pasteError"));
    }

    setPasteBusy(false);
  };

  // An assistant in the family's own browser may fill the form. It cannot send it.
  usePageTool({
    description:
      "Fill in Jariyah's form for beginning a khatam with the name of the person who died and the date of death. This only fills the fields on the page. The family member must check them, confirm they have the family's permission and continue themselves; nothing is created by this tool.",
    execute: (input) => {
      setStep(1);
      return fill({ nameArabic: input.name_arabic, nameLatin: input.name, passedOn: input.passed_on })
        ? "Filled in. Ask the family member to check the name and the date, tick the permission box and continue."
        : "Nothing was filled in. Pass a name, and a date as YYYY-MM-DD that is not in the future.";
    },
    inputSchema: {
      properties: {
        name: { description: "The name exactly as the family wrote it, in Latin letters.", type: "string" },
        name_arabic: { description: "The name in Arabic script, only if the family wrote it so.", type: "string" },
        passed_on: { description: "The date of death, YYYY-MM-DD.", type: "string" },
      },
      required: ["name"],
      type: "object",
    },
    name: "fill_khatam_form",
  });

  const chooseLocale = (next: Locale) => {
    setLocale(next);
    setTranslationId(defaultTranslations[next] ?? 0);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/memorials", {
        body: JSON.stringify({
          claimHours,
          locale,
          nameArabic,
          nameLatin,
          passedOn,
          ramadanFirstFast: ramadan && overRamadan ? firstFast : null,
          remembrance,
          reminders,
          targetCount,
          translationId,
          unit,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const result = (await response.json()) as { error?: string; ok: boolean; slug?: string };

      if (result.ok && result.slug) {
        // A full navigation: the memorial now exists, and nothing must strand the family on this form.
        window.location.assign(`/m/${result.slug}/share?new=1`);
        return;
      }

      setError(
        result.error === "invalid"
          ? t("create.errorInvalid")
          : result.error === "unavailable"
            ? t("create.errorUnavailable")
            : t("app.error"),
      );
    } catch {
      setError(t("app.error"));
    }

    setBusy(false);
  };

  const hourLabel = (hours: number) =>
    hours === 24 ? t("create.hours24") : hours === 168 ? t("create.hours168") : t("create.hours72");

  return (
    <form
      className="mt-8"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canContinue || busy) {
          return;
        }

        if (step < STEPS) {
          setStep(step + 1);
          window.scrollTo({ top: 0 });
        } else {
          submit();
        }
      }}
    >
      <div aria-hidden className="mb-2 flex gap-1.5">
        {Array.from({ length: STEPS + 1 }, (_, index) => (
          <span className={`h-1 flex-1 rounded-full ${index < step ? "bg-gold" : "bg-rule"}`} key={index} />
        ))}
      </div>
      <p className="eyebrow">{t("create.stepOf", { n: step, total: STEPS + 1 })}</p>

      {step === 1 && (
        <fieldset className="mt-5 flex animate-fade flex-col gap-5">
          <legend className="font-serif text-2xl leading-snug">{t("create.whoTitle")}</legend>
          {pasteEnabled && (
            <details className="card group mt-5 px-4 py-1 [&[open]]:pb-4">
              <summary className="flex min-h-[2.75rem] cursor-pointer select-none list-none items-center justify-between gap-3 text-[0.95rem] font-medium text-ink/85 [&::-webkit-details-marker]:hidden">
                {t("create.pasteTitle")}
                <span
                  aria-hidden
                  className="text-lg leading-none text-ink/40 transition-transform duration-150 ease-out group-open:rotate-90 motion-reduce:transition-none rtl:-scale-x-100"
                >
                  ›
                </span>
              </summary>
              <p className="text-[0.9rem] leading-relaxed text-ink/70">{t("create.pasteLead")}</p>
              <label className="label mt-4" htmlFor="announcement">
                {t("create.pasteLabel")}
              </label>
              <textarea
                className="field min-h-[7.5rem] resize-y py-3 leading-relaxed"
                id="announcement"
                maxLength={MAX_ANNOUNCEMENT_LENGTH}
                onChange={(event) => setAnnouncement(event.target.value)}
                rows={4}
                value={announcement}
              />
              <p className="hint">{t("create.pastePrivacy")}</p>
              <button
                className="btn-line mt-4 w-full"
                disabled={pasteBusy || announcement.trim().length < 10}
                onClick={readAnnouncement}
                type="button"
              >
                {pasteBusy ? t("create.pasteBusy") : t("create.pasteButton")}
              </button>
            </details>
          )}
          {pasteNote && (
            <p className="text-[0.9rem] leading-relaxed text-ink/75" role="status">
              {pasteNote}
            </p>
          )}
          <div className={pasteEnabled ? "" : "mt-5"}>
            <label className="label" htmlFor="name-latin">
              {t("create.nameLatin")}
            </label>
            <input
              autoComplete="off"
              className="field"
              id="name-latin"
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => setNameLatin(event.target.value)}
              placeholder={t("create.nameLatinPh")}
              required
              value={nameLatin}
            />
          </div>
          <div>
            <label className="label" htmlFor="name-arabic">
              {t("create.nameArabic")}
            </label>
            <input
              autoComplete="off"
              className="field font-naskh text-xl"
              dir="rtl"
              id="name-arabic"
              lang="ar"
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => setNameArabic(event.target.value)}
              value={nameArabic}
            />
          </div>
          <div>
            <label className="label" htmlFor="remembrance">
              {t("create.remembrance")}
            </label>
            <input
              autoComplete="off"
              className="field"
              id="remembrance"
              maxLength={MAX_REMEMBRANCE_LENGTH}
              onChange={(event) => setRemembrance(event.target.value)}
              placeholder={t("create.remembrancePh")}
              value={remembrance}
            />
          </div>
          <label className="flex min-h-[2.75rem] items-start gap-3 text-[0.95rem] leading-snug">
            <input
              checked={consent}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--sage))]"
              onChange={(event) => setConsent(event.target.checked)}
              required
              type="checkbox"
            />
            {t("create.consent")}
          </label>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset className="mt-5 animate-fade">
          <legend className="font-serif text-2xl leading-snug">{t("create.whenTitle")}</legend>
          <div className="mt-5">
            <label className="label" htmlFor="passed-on">
              {t("create.passedOn")}
            </label>
            <input
              className="field"
              id="passed-on"
              max={today}
              onChange={(event) => setPassedOn(event.target.value)}
              required
              type="date"
              value={passedOn}
            />
            {validDate && <p className="hint">{t("create.hijri", { date: formatHijri(passedOn, locale) })}</p>}
          </div>
        </fieldset>
      )}

      {step === 3 && (
        <div className="mt-5 flex animate-fade flex-col gap-7">
          <h2 className="font-serif text-2xl leading-snug">{t("create.goalTitle")}</h2>

          {ramadan && (
            <div className="card px-4 py-3.5 has-[:checked]:border-sage has-[:checked]:bg-sage/[0.06]">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  checked={overRamadan}
                  className="mt-1 h-5 w-5 shrink-0 accent-[rgb(var(--sage))]"
                  onChange={(event) => setOverRamadan(event.target.checked)}
                  type="checkbox"
                />
                <span>
                  <span className="block font-medium">{t("ramadan.createOption")}</span>
                  <span className="block text-sm text-ink/65">{t("ramadan.createOptionHint")}</span>
                </span>
              </label>
              {overRamadan && (
                <div className="mt-4 animate-fade">
                  <label className="label" htmlFor="first-fast">
                    {t("ramadan.firstFast")}
                  </label>
                  <input
                    className="field"
                    id="first-fast"
                    max={addDays(ramadan.firstFast, FIRST_FAST_LEEWAY_DAYS)}
                    min={addDays(ramadan.firstFast, -FIRST_FAST_LEEWAY_DAYS)}
                    onChange={(event) => setFirstFast(event.target.value)}
                    required
                    type="date"
                    value={firstFast}
                  />
                  <p className="hint">{t("ramadan.firstFastHint", { date: formatGregorian(ramadan.firstFast, locale) })}</p>
                </div>
              )}
            </div>
          )}

          <fieldset>
            <legend className="label">{t("create.unit")}</legend>
            <div className="flex flex-col gap-2">
              {(["juz", "hizb"] as const).map((option) => {
                const disabled = option === "hizb" && !hizbAvailable;
                return (
                  <label
                    className={`card flex cursor-pointer items-start gap-3 px-4 py-3.5 has-[:checked]:border-sage has-[:checked]:bg-sage/[0.06] ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                    key={option}
                  >
                    <input
                      checked={unit === option}
                      className="mt-1 h-4 w-4 accent-[rgb(var(--sage))]"
                      disabled={disabled}
                      name="unit"
                      onChange={() => setUnit(option)}
                      type="radio"
                    />
                    <span>
                      <span className="block font-medium">{t(option === "juz" ? "create.unitJuz" : "create.unitHizb")}</span>
                      <span className="block text-sm text-ink/65">
                        {disabled ? t("create.unitUnavailable") : t(option === "juz" ? "create.unitJuzHint" : "create.unitHizbHint")}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label">{t("create.claimWindow")}</legend>
            <div className="grid grid-cols-3 gap-2">
              {CLAIM_HOUR_CHOICES.map((hours) => (
                <label
                  className="card flex min-h-[3rem] cursor-pointer items-center justify-center px-2 text-center text-[0.95rem] has-[:checked]:border-sage has-[:checked]:bg-sage/[0.06]"
                  key={hours}
                >
                  <input
                    checked={claimHours === hours}
                    className="sr-only"
                    name="claim-hours"
                    onChange={() => setClaimHours(hours)}
                    type="radio"
                  />
                  {hourLabel(hours)}
                </label>
              ))}
            </div>
            <p className="hint">{t("create.claimWindowHint")}</p>
          </fieldset>

          <div>
            <label className="label" htmlFor="khatams">
              {t("create.khatams")}
            </label>
            <select className="field" id="khatams" onChange={(event) => setTargetCount(Number(event.target.value))} value={targetCount}>
              {[1, 2, 3, 4, 5, 6, 7].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
            <p className="hint">{t("create.khatamsHint")}</p>
          </div>

          <div>
            <label className="label" htmlFor="page-language">
              {t("create.pageLanguage")}
            </label>
            <select className="field" id="page-language" onChange={(event) => chooseLocale(event.target.value as Locale)} value={locale}>
              {LOCALES.map((option) => (
                <option key={option} value={option}>
                  {LANGUAGE_NAMES[option]}
                </option>
              ))}
            </select>
            <p className="hint">{t("create.pageLanguageHint")}</p>
          </div>

          <div>
            <label className="label" htmlFor="translation">
              {t("create.translation")}
            </label>
            <select className="field" id="translation" onChange={(event) => setTranslationId(Number(event.target.value))} value={translationId}>
              <option value={0}>{t("create.translationNone")}</option>
              {translations.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name} ({option.language.charAt(0).toUpperCase() + option.language.slice(1)})
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="label">{t("create.reminders")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {REMINDERS.map((kind) => (
                <label
                  className="card flex min-h-[3rem] cursor-pointer items-center gap-3 px-4 text-[0.95rem] has-[:checked]:border-sage has-[:checked]:bg-sage/[0.06]"
                  key={kind}
                >
                  <input
                    checked={reminders.includes(kind)}
                    className="h-4 w-4 accent-[rgb(var(--sage))]"
                    onChange={(event) =>
                      setReminders((held) => (event.target.checked ? [...held, kind] : held.filter((item) => item !== kind)))
                    }
                    type="checkbox"
                  />
                  {t(`create.${kind}`)}
                </label>
              ))}
            </div>
            <p className="hint">{t("create.remindersHint")}</p>
          </fieldset>
        </div>
      )}

      {error && (
        <p className="mt-5 rounded-xl border border-rule bg-leaf px-4 py-3 text-sm" role="alert">
          {error}
        </p>
      )}

      <div className="mt-8 flex gap-2">
        {step > 1 && (
          <button className="btn-line" disabled={busy} onClick={() => setStep(step - 1)} type="button">
            {t("create.previous")}
          </button>
        )}
        <button className="btn-ink flex-1" disabled={!canContinue || busy} type="submit">
          {step < STEPS ? t("create.next") : busy ? t("create.creating") : t("create.submit")}
        </button>
      </div>
    </form>
  );
}
