import { getTranslations } from "next-intl/server";

import type { PartStatus } from "@/lib/memorial-types";
import { OG_SIZE, renderCard } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Jariyah";

const SAMPLE = "ddddcdd.dc dd.d..dc.dd.c..dc.dd".replace(/ /g, "").slice(0, 30);

export default async function HomeCard() {
  const t = await getTranslations({ locale: "en", namespace: "home" });
  const parts = [...SAMPLE].map((mark): PartStatus => (mark === "d" ? "done" : mark === "c" ? "claimed" : "open"));

  return renderCard({ eyebrow: "", lines: [t("cardLine")], parts, title: "Jariyah" });
}
