import { NextRequest } from "next/server";

import { fail, isSameOrigin, json, readBody } from "@/lib/http";
import {
  AnnouncementUnavailable,
  MAX_ANNOUNCEMENT_LENGTH,
  isAnnouncementConfigured,
  readAnnouncement,
} from "@/lib/library/announcement";
import { takeAllowance } from "@/lib/library/store";
import { readAuth } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reads a pasted announcement and hands back the name and date found in it,
 * for the person creating the page to check. Nothing is saved here, and the
 * announcement itself is not kept.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return fail("forbidden");
  }

  const auth = await readAuth();
  if (!auth) {
    return fail("forbidden");
  }

  if (!isAnnouncementConfigured()) {
    return fail("unavailable");
  }

  const body = await readBody(request);
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 10 || text.length > MAX_ANNOUNCEMENT_LENGTH) {
    return fail("invalid");
  }

  // The family's own calendar day, which may already be tomorrow by the server's clock.
  const serverToday = new Date().toISOString().slice(0, 10);
  const today =
    typeof body.today === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(body.today) &&
    Math.abs(Date.parse(body.today) - Date.parse(serverToday)) <= 24 * 60 * 60 * 1000
      ? body.today
      : serverToday;

  if (!(await takeAllowance("announcement"))) {
    return fail("unavailable", { reason: "limit" });
  }

  try {
    return json({ ok: true, ...(await readAnnouncement(text, today)) });
  } catch (error) {
    console.error(
      "announcement reading failed:",
      error instanceof AnnouncementUnavailable || error instanceof Error ? error.message : "unknown",
    );
    return fail("unavailable");
  }
}
