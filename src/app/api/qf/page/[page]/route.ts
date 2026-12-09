import { NextRequest, NextResponse } from "next/server";

import { MUSHAF_PAGES } from "@/lib/constants";
import { getPage, isKnownTranslation } from "@/lib/qf/content";

/** QF proxy: one mushaf page with glyph words, translation and ayah audio. */
export async function GET(request: NextRequest, { params }: { params: { page: string } }) {
  const page = Number.parseInt(params.page, 10);
  if (!Number.isInteger(page) || page < 1 || page > MUSHAF_PAGES) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const requested = Number.parseInt(request.nextUrl.searchParams.get("t") ?? "", 10);
  const translationId =
    Number.isInteger(requested) && requested > 0 && (await isKnownTranslation(requested)) ? requested : null;

  const data = await getPage(page, translationId);
  if (!data) {
    return NextResponse.json({ error: "unavailable" }, { status: 404 });
  }

  return NextResponse.json(data, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
