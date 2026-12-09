import "server-only";

import { NextRequest, NextResponse } from "next/server";

import type { Memorial } from "@/lib/db/schema";
import { getConfig } from "@/lib/env";
import { getMemorialBySlug, resolveViewer, type ServiceError, type Viewer } from "@/lib/memorial";

const STATUS: Record<ServiceError, number> = {
  closed: 409,
  forbidden: 403,
  has_claim: 409,
  invalid: 400,
  not_found: 404,
  not_yours: 403,
  taken: 409,
  unavailable: 503,
};

export const json = (body: unknown, status = 200): NextResponse =>
  NextResponse.json(body, { headers: { "Cache-Control": "no-store" }, status });

export const fail = (error: ServiceError, extra: object = {}): NextResponse =>
  json({ error, ok: false, ...extra }, STATUS[error]);

/** State-changing requests must come from this app's own pages. */
export const isSameOrigin = (request: NextRequest): boolean => {
  const origin = request.headers.get("origin");
  if (!origin) {
    return request.headers.get("sec-fetch-site") === "same-origin";
  }

  return origin === new URL(getConfig().appBaseUrl).origin || origin === request.nextUrl.origin;
};

export const readBody = async (request: NextRequest): Promise<Record<string, unknown>> => {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

export const loadMemorial = async (
  slug: string,
): Promise<{ memorial: Memorial; viewer: Viewer } | null> => {
  const memorial = await getMemorialBySlug(slug);
  if (!memorial) {
    return null;
  }

  return { memorial, viewer: await resolveViewer(memorial) };
};
