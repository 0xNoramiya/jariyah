// Sends the librarian to the shelves for each topic on the library page and
// keeps the passage IDs it settles on in src/lib/library/sheets.json.
//
//   pnpm library:research            every topic
//   pnpm library:research reading    one topic, by key
//
// Each run spends Claude tokens and Qaf searches. Read the result on the
// library page before it ships: the librarian can be wrong.
import fs from "node:fs";
import path from "node:path";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const main = async () => {
  const { findPassages } = await import("@/lib/library/agent");
  const { loadPassages } = await import("@/lib/library/passages");
  const { TOPICS } = await import("@/lib/library/topics");

  const file = path.join(process.cwd(), "src/lib/library/sheets.json");
  const sheets = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  const only = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);

  for (const topic of TOPICS) {
    if (only.length > 0 && !only.includes(topic.key)) {
      continue;
    }

    const started = Date.now();
    const steps: string[] = [];
    const found = await findPassages(topic.brief, "en", {
      maxReads: 12,
      maxSearches: 12,
      onStep: (step) => steps.push(step.kind === "search" ? `search:${step.shelf}` : step.kind),
    });

    sheets[topic.key] = { foundOn: today, passages: found.passages };
    fs.writeFileSync(file, `${JSON.stringify(sheets, null, 2)}\n`);

    const { usage } = found;
    // Claude Opus 5.5: $4 in, $20 out, $0.20 cache read, $5 cache write, per million tokens.
    const cost =
      (usage.inputTokens * 4 + usage.outputTokens * 20 + usage.cacheReadTokens * 0.2 + usage.cacheWriteTokens * 5) / 1e6;
    console.log(
      `\n== ${topic.key}: ${found.status}, ${found.passages.length} passages, ${Math.round((Date.now() - started) / 1000)}s, ` +
        `${usage.turns} turns, ${usage.searches} searches, ${usage.reads} reads, ~$${cost.toFixed(2)}`,
    );
    console.log(`   tokens in ${usage.inputTokens} out ${usage.outputTokens} cache read ${usage.cacheReadTokens} write ${usage.cacheWriteTokens}`);
    console.log(`   steps: ${steps.join(" ")}`);
    for (const passage of await loadPassages(found.passages, "en")) {
      console.log(`   - [${passage.shelf}] ${passage.citation} (${passage.text.length} chars)`);
      if (process.env.SHOW_TEXT) {
        console.log(`       ${passage.text.replace(/\s+/g, " ").slice(0, Number(process.env.SHOW_TEXT) || 400)}`);
      }
    }
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
