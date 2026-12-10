import { getTranslations } from "next-intl/server";

/** What a reader should know before the passages: whose words these are, and whose they are not. */
export default async function LibraryNote() {
  const t = await getTranslations("library");

  return (
    <aside className="rounded-2xl border border-rule px-4 py-4 text-[0.9rem] leading-relaxed text-ink/75 sm:px-5">
      <h2 className="eyebrow">{t("noteTitle")}</h2>
      <ul className="mt-2.5 flex flex-col gap-2">
        <li>{t("note1")}</li>
        <li>{t("note2")}</li>
        <li>{t("note3")}</li>
      </ul>
    </aside>
  );
}
