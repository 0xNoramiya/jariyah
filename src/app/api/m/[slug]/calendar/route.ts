import { getTranslations } from "next-intl/server";

import { appUrl } from "@/lib/env";
import { fail, loadMemorial } from "@/lib/http";
import { getOrganiserView } from "@/lib/memorial";

export const dynamic = "force-dynamic";

const escapeText = (value: string) => value.replace(/[\;,]/g, (char) => `\\${char}`).replace(/\r?\n/g, "\\n");
const compact = (date: string) => date.replace(/-/g, "");
const nextDay = (date: string) => {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
};

/**
 * The days the family chose to mark, as a calendar file for their own phone.
 * Jariyah sends no messages: the reminder lives in the family's calendar.
 */
export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const loaded = await loadMemorial(params.slug);
  if (!loaded) {
    return fail("not_found");
  }

  const { memorial, viewer } = loaded;
  if (!viewer.isOrganiser) {
    return fail("forbidden");
  }

  const t = await getTranslations("create");
  const { reminders } = await getOrganiserView(memorial);
  const url = appUrl(`/m/${memorial.slug}`);
  const stamp = `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jariyah//Memorial days//EN",
    "CALSCALE:GREGORIAN",
    ...reminders.flatMap((reminder) => [
      "BEGIN:VEVENT",
      `UID:${memorial.slug}-${reminder.kind}@jariyah`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(reminder.sendOn)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(reminder.sendOn))}`,
      ...(reminder.kind === "anniversary" ? ["RRULE:FREQ=YEARLY"] : []),
      `SUMMARY:${escapeText(`${memorial.nameLatin}: ${t(reminder.kind)}`)}`,
      `DESCRIPTION:${escapeText(url)}`,
      `URL:${url}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];

  return new Response(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="jariyah-${memorial.slug}.ics"`,
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
