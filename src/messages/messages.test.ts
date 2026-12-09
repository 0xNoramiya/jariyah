import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";

import { LOCALES, intlTag } from "@/lib/constants";

import ar from "./ar.json";
import en from "./en.json";
import id from "./id.json";
import ms from "./ms.json";
import ur from "./ur.json";

type Messages = Record<string, Record<string, string>>;
const all: Record<string, Messages> = { ar, en, id, ms, ur };

const flat = (messages: Messages) =>
  Object.entries(messages).flatMap(([section, entries]) =>
    Object.entries(entries).map(([key, value]) => [`${section}.${key}`, value] as const),
  );

interface Element {
  options?: Record<string, { value: Element[] }>;
  type: number;
  value?: string;
}

/** Names of the values a message takes, read from its parsed form. */
const argumentsOf = (message: string, locale = "en"): string[] => {
  const names = new Set<string>();
  const walk = (elements: Element[]) => {
    for (const element of elements) {
      // 0 is literal text and 7 is the plural "#"; everything else names a value.
      if (element.type !== 0 && element.type !== 7 && element.value) {
        names.add(element.value);
      }
      for (const option of Object.values(element.options ?? {})) {
        walk(option.value);
      }
    }
  };

  walk(new IntlMessageFormat(message, locale).getAst() as Element[]);
  return [...names].sort();
};

// Reward is spoken of in three places only: the reader's own intention and the
// optional dua wording. Nowhere else may the app say what happens to it.
const ALLOWED = new Set(["claim.intentionBody", "dua.wordingTranslation", "dua.wordingBody"]);
const REWARD = /reward|pahala|ganjaran|ثواب|اجر|أجر/i;

describe("messages", () => {
  it("has a file for every language", () => {
    expect(Object.keys(all).sort()).toEqual([...LOCALES].sort());
  });

  for (const locale of LOCALES) {
    describe(locale, () => {
      it("has exactly the English keys", () => {
        expect(flat(all[locale]).map(([key]) => key).sort()).toEqual(flat(en).map(([key]) => key).sort());
      });

      it("parses and takes the same values as the English", () => {
        const source = Object.fromEntries(flat(en));
        for (const [key, value] of flat(all[locale])) {
          expect(argumentsOf(value, intlTag(locale)), key).toEqual(argumentsOf(source[key]));
        }
      });

      it("speaks of reward only in the intention note and the optional dua", () => {
        for (const [key, value] of flat(all[locale])) {
          if (!ALLOWED.has(key)) {
            expect(REWARD.test(value), `${key}: ${value}`).toBe(false);
          }
        }
      });
    });
  }
});
