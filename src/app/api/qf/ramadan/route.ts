import { NextRequest, NextResponse } from "next/server";

import { getRamadanVerses, isKnownTranslation } from "@/lib/qf/content";

/** QF proxy: the verses shown during a Ramadan khatam, with translation and audio. */
export async function GET(request: NextRequest) {
  const requested = Number.parseInt(request.nextUrl.searchParams.get("t") ?? "", 10);
  const translationId =
    Number.isInteger(requested) && requested > 0 && (await isKnownTranslation(requested)) ? requested : null;
  const lastTen = request.nextUrl.searchParams.get("last") === "1";

  return NextResponse.json(await getRamadanVerses(translationId, lastTen), {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
