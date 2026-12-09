#!/usr/bin/env node
// Seeds a demo memorial for a fictional name.
//
//   node scripts/seed.mjs [doneCount]        an ordinary memorial, with that many juz read
//   node scripts/seed.mjs ramadan [night]    a Ramadan khatam seen on that night of the month (default 12)
//   node scripts/seed.mjs ramadan soon       a Ramadan khatam for the coming Ramadan, before it begins
//
// "ramadan [night]" sets the first day of fasting that many days back from today, so the page can be
// shown mid-month at any time of year. It is demo data: the app itself only accepts a real Ramadan.
import crypto from "node:crypto";
import { createRequire } from "node:module";

import postgres from "postgres";

const require = createRequire(import.meta.url);
require("@next/env").loadEnvConfig(process.cwd());

const RANGES = [
  ["1:1", "2:141"], ["2:142", "2:252"], ["2:253", "3:92"], ["3:93", "4:23"], ["4:24", "4:147"],
  ["4:148", "5:81"], ["5:82", "6:110"], ["6:111", "7:87"], ["7:88", "8:40"], ["8:41", "9:92"],
  ["9:93", "11:5"], ["11:6", "12:52"], ["12:53", "14:52"], ["15:1", "16:128"], ["17:1", "18:74"],
  ["18:75", "20:135"], ["21:1", "22:78"], ["23:1", "25:20"], ["25:21", "27:55"], ["27:56", "29:45"],
  ["29:46", "33:30"], ["33:31", "36:27"], ["36:28", "39:31"], ["39:32", "41:46"], ["41:47", "45:37"],
  ["46:1", "51:30"], ["51:31", "57:29"], ["58:1", "66:12"], ["67:1", "77:50"], ["78:1", "114:6"],
];

const DAY = 24 * 60 * 60 * 1000;
const isoOf = (date) => date.toISOString().slice(0, 10);
// Today by this machine's own calendar, held at noon UTC so that day arithmetic never crosses a date line.
const here = new Date();
const today = new Date(Date.UTC(here.getFullYear(), here.getMonth(), here.getDate(), 12));
const hijriMonthAndDay = (date) => {
  const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", timeZone: "UTC" })
    .formatToParts(date);
  return [Number(parts.find((part) => part.type === "month").value), Number(parts.find((part) => part.type === "day").value)];
};

/** The first day of the coming Ramadan by the calculated calendar. */
const comingRamadan = () => {
  for (let step = 1; step < 360; step += 1) {
    const date = new Date(today.getTime() + step * DAY);
    const [month, day] = hijriMonthAndDay(date);
    if (month === 9 && day === 1) {
      return date;
    }
  }

  throw new Error("No Ramadan found in the coming year.");
};

const ramadan = process.argv[2] === "ramadan";
const soon = ramadan && process.argv[3] === "soon";
const night = ramadan && !soon ? Math.min(Math.max(Number(process.argv[3] ?? 12) || 12, 1), 29) : 0;
const firstFast = soon ? comingRamadan() : ramadan ? new Date(today.getTime() - (night - 1) * DAY) : null;
const doneCount = ramadan ? 0 : Math.min(Math.max(Number(process.argv[2] ?? 12), 0), 30);

// Ordinary memorial: seeded readers finish from the end backwards, so the first juz stay open to try.
// Ramadan khatam: the nights so far are read, but for two that simply stayed open; a few readers have
// already chosen a night ahead, and tonight's part is open.
const leftOpen = new Set([Math.ceil(night / 3), Math.ceil((night * 3) / 4)]);
const done = ramadan
  ? new Set(Array.from({ length: Math.max(night - 1, 0) }, (_, i) => i + 1).filter((no) => !leftOpen.has(no)))
  : new Set(Array.from({ length: doneCount }, (_, i) => 30 - i));
const ahead = ramadan ? new Set(soon ? [1, 2, 3, 7, 15, 21, 27] : [night + 1, night + 3, night + 4, 27].filter((no) => no <= 30)) : new Set();

const slug = `demo${crypto.randomBytes(4).toString("hex").slice(0, 6)}`;
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });

try {
  await sql.begin(async (tx) => {
    const [memorial] = ramadan
      ? await tx`
          insert into memorials (slug, name_latin, name_arabic, passed_on, remembrance, locale, translation_id, ramadan_first_fast)
          values (${slug}, 'Hajjah Siti Aminah', 'سيتي أمينة', current_date - 214, 'Ibu yang selalu membangunkan kami untuk sahur', 'id', 33, ${isoOf(firstFast)})
          returning id`
      : await tx`
          insert into memorials (slug, name_latin, name_arabic, passed_on, remembrance, locale, translation_id)
          values (${slug}, 'Haji Ahmad Fauzi', 'أحمد فوزي', current_date - 3, 'Ayah, guru, dan sahabat bagi banyak orang', 'id', 33)
          returning id`;
    await tx`insert into organisers (memorial_id, qf_sub) values (${memorial.id}, 'seed-organiser')`;
    const [khatam] = await tx`insert into khatams (memorial_id) values (${memorial.id}) returning id`;

    for (const [index, [from, to]] of RANGES.entries()) {
      const partNo = index + 1;
      if (done.has(partNo)) {
        const [reader] = await tx`
          insert into readers (memorial_id, display_name) values (${memorial.id}, '') returning id`;
        await tx`
          insert into parts (khatam_id, part_no, verse_from, verse_to, status, reader_id, claimed_at, done_at)
          values (${khatam.id}, ${partNo}, ${from}, ${to}, 'done', ${reader.id}, now(), now())`;
      } else if (ahead.has(partNo)) {
        // Held until the part's own night has passed, as the app holds it.
        const [reader] = await tx`
          insert into readers (memorial_id, display_name) values (${memorial.id}, '') returning id`;
        const heldUntil = new Date(firstFast.getTime() + Math.min(partNo, 29) * DAY);
        await tx`
          insert into parts (khatam_id, part_no, verse_from, verse_to, status, reader_id, claimed_at, expires_at)
          values (${khatam.id}, ${partNo}, ${from}, ${to}, 'claimed', ${reader.id}, now(), ${heldUntil})`;
      } else {
        await tx`
          insert into parts (khatam_id, part_no, verse_from, verse_to)
          values (${khatam.id}, ${partNo}, ${from}, ${to})`;
      }
    }

    for (let i = 0; i < done.size * 2; i += 1) {
      await tx`insert into duas (memorial_id) values (${memorial.id})`;
    }
  });

  console.log(`${process.env.APP_BASE_URL ?? "http://localhost:3000"}/m/${slug}`);
} finally {
  await sql.end();
}
