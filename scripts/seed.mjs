#!/usr/bin/env node
// Seeds a demo memorial for a fictional name. Usage: node scripts/seed.mjs [doneCount]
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

const doneCount = Math.min(Math.max(Number(process.argv[2] ?? 12), 0), 30);
const slug = `demo${crypto.randomBytes(4).toString("hex").slice(0, 6)}`;
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });

try {
  await sql.begin(async (tx) => {
    const [memorial] = await tx`
      insert into memorials (slug, name_latin, name_arabic, passed_on, remembrance, locale, translation_id)
      values (${slug}, 'Haji Ahmad Fauzi', 'أحمد فوزي', current_date - 3, 'Ayah, guru, dan sahabat bagi banyak orang', 'id', 33)
      returning id`;
    await tx`insert into organisers (memorial_id, qf_sub) values (${memorial.id}, 'seed-organiser')`;
    const [khatam] = await tx`insert into khatams (memorial_id) values (${memorial.id}) returning id`;

    // Seeded readers finish from the end backwards, so the first juz stay open to try.
    const done = new Set(Array.from({ length: doneCount }, (_, i) => 30 - i));
    for (const [index, [from, to]] of RANGES.entries()) {
      const partNo = index + 1;
      if (done.has(partNo)) {
        const [reader] = await tx`
          insert into readers (memorial_id, display_name) values (${memorial.id}, '') returning id`;
        await tx`
          insert into parts (khatam_id, part_no, verse_from, verse_to, status, reader_id, claimed_at, done_at)
          values (${khatam.id}, ${partNo}, ${from}, ${to}, 'done', ${reader.id}, now(), now())`;
      } else {
        await tx`
          insert into parts (khatam_id, part_no, verse_from, verse_to)
          values (${khatam.id}, ${partNo}, ${from}, ${to})`;
      }
    }

    for (let i = 0; i < doneCount * 2; i += 1) {
      await tx`insert into duas (memorial_id) values (${memorial.id})`;
    }
  });

  console.log(`${process.env.APP_BASE_URL ?? "http://localhost:3000"}/m/${slug}`);
} finally {
  await sql.end();
}
