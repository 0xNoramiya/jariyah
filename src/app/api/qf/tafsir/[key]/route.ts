import { NextRequest, NextResponse } from "next/server";

import { DEFAULT_LOCALE, isLocale } from "@/lib/constants";
import { getTafsirNote } from "@/lib/qf/content";
import { isVerseKey } from "@/lib/qf/structure";

/** QF proxy: a short scholar-written tafsir passage for one ayah. Never generated. */
export async function GET(request: NextRequest, { params }: { params: { key: string } }) {
  const key = decodeURIComponent(params.key);
  if (!isVerseKey(key)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const requested = request.nextUrl.searchParams.get("l");
  const note = await getTafsirNote(key, isLocale(requested) ? requested : DEFAULT_LOCALE);
  if (!note) {
    return NextResponse.json({ error: "unavailable" }, { status: 404 });
  }

  return NextResponse.json(note, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
