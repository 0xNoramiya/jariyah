import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import GuestSignIn from "@/components/guest-sign-in";
import ManagePanel from "@/components/manage-panel";
import { appUrl, getConfig } from "@/lib/env";
import { createOrganiserInvite, getMemorialBySlug, getOrganiserView, getState, resolveViewer } from "@/lib/memorial";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

export default async function ManagePage({ params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const viewer = await resolveViewer(memorial);
  if (!viewer.isOrganiser) {
    const t = await getTranslations();
    return (
      <main className="mx-auto flex min-h-[60dvh] w-full max-w-page flex-col items-center justify-center px-5 text-center">
        <p className="max-w-[36ch] text-ink/70">{t("manage.notOrganiser")}</p>
        {!viewer.account && (
          <>
            <a className="btn-ink mt-6" href={`/api/auth/start?returnTo=${encodeURIComponent(`/m/${memorial.slug}/manage`)}`}>
              {t("app.signIn")}
            </a>
            {getConfig().guestSignIn && (
              <GuestSignIn className="mt-3" label={t("app.guest")} returnTo={`/m/${memorial.slug}/manage`} />
            )}
          </>
        )}
        <Link className="btn-quiet mt-3" href={`/m/${memorial.slug}`}>
          {t("app.back")}
        </Link>
      </main>
    );
  }

  const [state, view] = await Promise.all([getState(memorial, viewer), getOrganiserView(memorial)]);
  const inviteUrl = viewer.isOwner
    ? appUrl(`/m/${memorial.slug}/join?t=${encodeURIComponent(createOrganiserInvite(memorial))}`)
    : null;

  return <ManagePanel inviteUrl={inviteUrl} state={state} view={view} />;
}
