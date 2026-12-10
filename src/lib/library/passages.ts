import "server-only";

import type { LibraryPassage, PassageRef } from "@/lib/library/shelves";
import { getPassage, qafLocale } from "@/lib/qaf/client";

/**
 * Turns kept passage IDs into what a page shows, by asking the library for
 * each one. A passage the library no longer holds is left out.
 */
export const loadPassages = async (refs: PassageRef[], locale: string): Promise<LibraryPassage[]> => {
  const names = qafLocale(locale);
  const loaded = await Promise.all(
    refs.map(async (ref): Promise<LibraryPassage | null> => {
      const passage = await getPassage(ref.id, names);
      return passage
        ? {
            citation: passage.title,
            id: passage.id,
            printUrl: passage.turathUrl,
            shelf: ref.shelf,
            text: passage.text,
            url: passage.url,
          }
        : null;
    }),
  );

  return loaded.filter((passage): passage is LibraryPassage => passage !== null);
};
