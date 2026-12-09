import { cookies } from "next/headers";
import { NextRequest } from "next/server";

import { LOCALE_COOKIE, isLocale } from "@/lib/constants";
import { fail, isSameOrigin, json, readBody } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return fail("forbidden");
  }

  const { locale } = await readBody(request);
  if (!isLocale(locale)) {
    return fail("invalid");
  }

  cookies().set(LOCALE_COOKIE, locale, { maxAge: 365 * 24 * 60 * 60, path: "/", sameSite: "lax" });
  return json({ ok: true });
}
