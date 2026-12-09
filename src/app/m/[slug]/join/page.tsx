import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import GuestSignIn from "@/components/guest-sign-in";
import JoinButton from "@/components/join-button";
import { getConfig } from "@/lib/env";
import { getMemorialBySlug, isValidOrganiserInvite, resolveViewer } from "@/lib/memorial";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

/** A family member accepts an invitation to help manage a memorial. */
export default async function JoinPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { t?: string };
}) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const t = await getTranslations();
  const token = searchParams.t ?? "";
  const viewer = await resolveViewer(memorial);
  if (viewer.isOrganiser) {
    redirect(`/m/${memorial.slug}/manage`);
  }

  const valid = isValidOrganiserInvite(memorial, token);
  const here = `/m/${memorial.slug}/join?t=${encodeURIComponent(token)}`;

  return (
    <main className="mx-auto w-full max-w-page px-5 pt-5">
      <Link className="font-serif text-base tracking-wide text-ink/65" href="/">
        {t("app.name")}
      </Link>
      <h1 className="mt-12 font-serif text-[1.9rem] leading-tight">{t("join.title", { name: memorial.nameLatin })}</h1>

      {!valid ? (
        <p className="mt-4 leading-relaxed text-ink/75">{t("join.expired")}</p>
      ) : (
        <>
          <p className="mt-4 leading-relaxed text-ink/75">{t("join.body")}</p>
          {viewer.account ? (
            <JoinButton failedLabel={t("join.expired")} label={t("join.accept")} slug={memorial.slug} token={token} />
          ) : (
            <>
              <a className="btn-ink mt-8 w-full" href={`/api/auth/start?returnTo=${encodeURIComponent(here)}`}>
                {t("app.signIn")}
              </a>
              {getConfig().guestSignIn && <GuestSignIn className="mt-3" label={t("app.guest")} returnTo={here} />}
            </>
          )}
        </>
      )}

      <Link className="btn-quiet mt-3 w-full" href={`/m/${memorial.slug}`}>
        {t("share.open")}
      </Link>
    </main>
  );
}
