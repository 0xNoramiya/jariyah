import { NextRequest, NextResponse } from "next/server";

import { getDuaVerses, isKnownTranslation } from "@/lib/qf/content";

/** QF proxy: the Quranic duas for the deceased, with translation and audio. */
export async function GET(request: NextRequest) {
  const requested = Number.parseInt(request.nextUrl.searchParams.get("t") ?? "", 10);
  const translationId =
    Number.isInteger(requested) && requested > 0 && (await isKnownTranslation(requested)) ? requested : null;

  return NextResponse.json(await getDuaVerses(translationId), {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
