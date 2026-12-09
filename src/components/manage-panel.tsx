"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import ConfirmSheet from "@/components/confirm-sheet";
import { act, useTimeZone } from "@/lib/client";
import { localeOf } from "@/lib/constants";
import { formatDateTime, formatGregorian } from "@/lib/dates";
import type { MemorialState, OrganiserView, ReminderKind } from "@/lib/memorial-types";

const REMINDERS: readonly ReminderKind[] = ["day7", "day40", "day100", "anniversary"];

interface Props {
  /** Present for the owner only. */
  inviteUrl: string | null;
  state: MemorialState;
  view: OrganiserView;
}

export default function ManagePanel({ inviteUrl, state, view }: Props) {
  const t = useTranslations();
  const locale = localeOf(useLocale());
  const format = useFormatter();
  const timeZone = useTimeZone();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reminders, setReminders] = useState<ReminderKind[]>(view.reminders.map((item) => item.kind));
  const [saved, setSaved] = useState(false);
  const [sadaqah, setSadaqah] = useState(state.sadaqahUrl ?? "");
  const [sadaqahNote, setSadaqahNote] = useState<"invalid" | "saved" | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const saveSadaqah = async () => {
    setBusy(true);
    const result = await act(state.slug, { action: "sadaqah", url: sadaqah });
    setBusy(false);
    setSadaqahNote(result.ok ? "saved" : "invalid");
  };

  const copyInvite = async () => {
    if (!inviteUrl) {
      return;
    }

    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is shown below to copy by hand */
    }
  };

  const partName = (no: number) => t(`units.${state.khatam.unit}`, { n: format.number(no) });

  const run = async (body: Record<string, unknown>, after?: () => void) => {
    setBusy(true);
    const result = await act(state.slug, body);
    setBusy(false);
    if (result.ok) {
      if (after) {
        after();
      } else {
        router.refresh();
      }
    }
  };

  const toggleReminder = (kind: ReminderKind, on: boolean) => {
    const next = on ? [...reminders, kind] : reminders.filter((item) => item !== kind);
    setReminders(next);
    setSaved(false);
    run({ action: "reminders", kinds: next }, () => setSaved(true));
  };

  const taken = view.parts.filter((part) => part.status !== "open");
  const openCount = view.parts.length - taken.length;
  const statusLabel = { claimed: t("manage.statusClaimed"), done: t("manage.statusDone"), open: t("manage.statusOpen") };
  const sendDates = new Map(view.reminders.map((item) => [item.kind, item.sendOn]));

  return (
    <main className="mx-auto w-full max-w-page px-5 pb-4 pt-5">
      <Link className="btn-quiet -ms-3 min-h-[2.75rem] text-sm" href={`/m/${state.slug}`}>
        <span aria-hidden className="rtl:-scale-x-100">
          ←
        </span>
        {state.nameLatin}
      </Link>
      <h1 className="mt-6 font-serif text-[1.9rem] leading-tight">{t("manage.title")}</h1>

      <section className="mt-10">
        <h2 className="eyebrow mb-3">{t("manage.notes")}</h2>
        {view.notes.length === 0 ? (
          <p className="text-ink/65">{t("manage.notesNone")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {view.notes.map((note) => (
              <li className="card px-5 py-4" key={note.id}>
                <p className="font-serif text-[1.02rem] leading-relaxed">{note.body}</p>
                <p className="mt-2 text-[0.8rem] text-ink/65">
                  {note.from ? t("manage.from", { name: note.from }) : t("manage.fromReader")}
                  <span aria-hidden className="mx-2 text-ink/25">
                    ·
                  </span>
                  {note.status === "approved" ? t("manage.shown") : note.status === "pending" ? t("manage.pending") : t("manage.hide")}
                </p>
                <div className="mt-3 flex gap-2">
                  {note.status !== "approved" && (
                    <button className="btn-line min-h-[2.75rem] px-4 text-sm" disabled={busy} onClick={() => run({ action: "approveNote", noteId: note.id })} type="button">
                      {t("manage.approve")}
                    </button>
                  )}
                  {note.status !== "hidden" && (
                    <button className="btn-quiet min-h-[2.75rem] text-sm" disabled={busy} onClick={() => run({ action: "hideNote", noteId: note.id })} type="button">
                      {t("manage.hide")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="eyebrow mb-1">{t("manage.parts")}</h2>
        <p className="hint mb-3">{t("manage.releaseHint")}</p>
        {taken.length === 0 && <p className="text-ink/65">{t("manage.partsNone")}</p>}
        <ul className={taken.length > 0 ? "divide-y divide-rule border-y border-rule" : "hidden"}>
          {taken.map((part) => (
            <li className="flex min-h-[3rem] items-center justify-between gap-3 py-1.5" key={part.no}>
              <span className="flex items-baseline gap-3">
                <span className="w-16 font-medium">{partName(part.no)}</span>
                <span className={`text-sm ${part.status === "done" ? "text-gold-ink" : part.status === "claimed" ? "text-sage" : "text-ink/65"}`}>
                  {statusLabel[part.status]}
                  {part.reader && ` ${t("manage.byReader", { name: part.reader })}`}
                </span>
              </span>
              {part.status === "claimed" && (
                <span className="flex items-center gap-2">
                  {part.expiresAt && <span className="text-[0.75rem] text-ink/65">{formatDateTime(part.expiresAt, locale, timeZone)}</span>}
                  <button className="btn-quiet min-h-[2.75rem] text-sm" disabled={busy} onClick={() => run({ action: "release", partNo: part.no })} type="button">
                    {t("manage.release")}
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {taken.length > 0 && openCount > 0 && <p className="hint">{t("manage.partsOpen", { count: openCount })}</p>}
      </section>

      <section className="mt-12">
        <h2 className="eyebrow mb-3">
          {t("manage.reminders")}
          {saved && <span className="ms-2 normal-case tracking-normal text-sage">{t("manage.remindersSaved")}</span>}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {REMINDERS.map((kind) => (
            <label
              className="card flex min-h-[3.25rem] cursor-pointer items-center gap-3 px-4 text-[0.95rem] has-[:checked]:border-sage has-[:checked]:bg-sage/[0.06]"
              key={kind}
            >
              <input
                checked={reminders.includes(kind)}
                className="h-4 w-4 accent-[rgb(var(--sage))]"
                onChange={(event) => toggleReminder(kind, event.target.checked)}
                type="checkbox"
              />
              <span>
                {t(`create.${kind}`)}
                {sendDates.has(kind) && (
                  <span className="block text-[0.75rem] text-ink/65">{formatGregorian(sendDates.get(kind) as string, locale)}</span>
                )}
              </span>
            </label>
          ))}
        </div>
        <p className="hint">{t("create.remindersHint")}</p>
        {reminders.length > 0 && (
          <a className="btn-line mt-3 w-full" download href={`/api/m/${state.slug}/calendar`}>
            {t("manage.calendar")}
          </a>
        )}
      </section>

      <section className="mt-12">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            saveSadaqah();
          }}
        >
          <label className="label" htmlFor="sadaqah-url">
            {t("manage.sadaqah")}
          </label>
          <div className="flex gap-2">
            <input
              autoComplete="off"
              className="field min-w-0 flex-1"
              dir="ltr"
              id="sadaqah-url"
              inputMode="url"
              onChange={(event) => {
                setSadaqah(event.target.value);
                setSadaqahNote(null);
              }}
              placeholder="https://www.launchgood.com/…"
              type="url"
              value={sadaqah}
            />
            <button className="btn-line shrink-0 px-5" disabled={busy} type="submit">
              {t("manage.sadaqahSave")}
            </button>
          </div>
          <p aria-live="polite" className="hint">
            {sadaqahNote === "invalid"
              ? t("manage.sadaqahInvalid")
              : sadaqahNote === "saved"
                ? t("manage.remindersSaved")
                : t("manage.sadaqahHint")}
          </p>
        </form>
      </section>

      {inviteUrl && (
        <section className="mt-12">
          <h2 className="eyebrow mb-3">{t("manage.invite")}</h2>
          <div className="card flex items-center gap-2 py-2 pe-2 ps-4">
            <p className="min-w-0 flex-1 truncate text-[0.9rem]" dir="ltr">
              {inviteUrl.replace(/^https?:\/\//, "")}
            </p>
            <button className="btn-line min-h-[2.75rem] shrink-0 px-4 text-sm" onClick={copyInvite} type="button">
              <span aria-live="polite">{copied ? t("share.copied") : t("share.copy")}</span>
            </button>
          </div>
          <p className="hint">{t("manage.inviteHint", { count: view.organisers })}</p>
        </section>
      )}

      <section className="mt-12 flex flex-col gap-3">
        <Link className="btn-line" href={`/m/${state.slug}/poster`}>
          {t("manage.poster")}
        </Link>
        <Link className="btn-line" href={`/m/${state.slug}/keepsake`}>
          {t("manage.keepsake")}
        </Link>
      </section>

      <section className="mt-12 flex flex-col gap-6 border-t border-rule pt-8">
        <div>
          <button
            className="btn-line w-full"
            disabled={busy}
            onClick={() => run({ action: state.status === "closed" ? "reopen" : "close" })}
            type="button"
          >
            {state.status === "closed" ? t("manage.reopen") : t("manage.close")}
          </button>
          <p className="hint">{t("manage.closeHint")}</p>
        </div>
        {state.viewer.isOwner && (
          <div>
            <button
              className="btn w-full border border-ink/25 text-ink/70 hover:border-ink/60"
              disabled={busy}
              onClick={() => setDeleting(true)}
              type="button"
            >
              {t("manage.delete")}
            </button>
            <p className="hint">{t("manage.deleteHint")}</p>
          </div>
        )}
      </section>

      <ConfirmSheet
        busy={busy}
        cancelLabel={t("app.cancel")}
        closeLabel={t("app.close")}
        confirmLabel={t("manage.delete")}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          run({ action: "delete" }, () => router.push("/"));
        }}
        open={deleting}
        title={t("manage.deleteConfirm")}
      />
    </main>
  );
}
