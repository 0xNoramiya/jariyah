import { NextRequest } from "next/server";

import { fail, isSameOrigin, json, loadMemorial, readBody } from "@/lib/http";
import {
  acceptOrganiserInvite,
  addNote,
  claimPart,
  deleteMemorial,
  finishPart,
  getState,
  markCredited,
  recordDua,
  recordListen,
  releasePart,
  reportMemorial,
  saveProgress,
  setMemorialStatus,
  setNoteStatus,
  setReminders,
  setSadaqahLink,
  startAnotherKhatam,
} from "@/lib/memorial";
import { creditReading, saveReadingSession } from "@/lib/qf/user";

export const dynamic = "force-dynamic";

/** Every change to a memorial goes through this one same-origin POST. */
export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  if (!isSameOrigin(request)) {
    return fail("forbidden");
  }

  const found = await loadMemorial(params.slug);
  if (!found) {
    return fail("not_found");
  }

  const { memorial, viewer } = found;
  const body = await readBody(request);
  const partNo = Number(body.partNo);

  switch (body.action) {
    case "claim": {
      const result = await claimPart(memorial, partNo, viewer, {
        displayName: body.displayName,
        showNameToFamily: body.showNameToFamily,
      });
      return result.ok ? json(result) : fail(result.error, { partNo: result.partNo });
    }

    case "finish": {
      const result = await finishPart(memorial, partNo, viewer);
      if (!result.ok) {
        return fail(result.error);
      }

      // Signed-in readers carry the reading into their own Quran.com history, once.
      let credited = result.alreadyCredited;
      if (viewer.sub && viewer.reader && !result.alreadyCredited) {
        credited = await creditReading({
          activeSeconds: result.activeSeconds,
          timezone: body.timezone,
          verseFrom: result.verseFrom,
          verseTo: result.verseTo,
        });
        if (credited) {
          await markCredited(result.partId, viewer.reader.id);
        }
      }

      return json({ credited, khatamCompleted: result.khatamCompleted, ok: true });
    }

    case "release": {
      const result = await releasePart(memorial, partNo, viewer);
      return result.ok ? json(result) : fail(result.error);
    }

    case "progress": {
      const result = await saveProgress(memorial, partNo, viewer, {
        addSeconds: body.addSeconds,
        lastPage: body.lastPage,
        lastVerse: body.lastVerse,
        leaving: body.leaving,
      });
      if (result.ok && viewer.sub && typeof body.lastVerse === "string" && body.syncSession === true) {
        await saveReadingSession(body.lastVerse);
      }

      return result.ok ? json(result) : fail(result.error);
    }

    case "dua": {
      const result = await recordDua(memorial, viewer);
      return result.ok ? json(result) : fail(result.error);
    }

    case "listen": {
      const result = await recordListen(memorial, Number(body.juz), viewer);
      return result.ok ? json(result) : fail(result.error);
    }

    case "note": {
      const result = await addNote(memorial, viewer, body.body);
      return result.ok ? json(result) : fail(result.error);
    }

    case "report": {
      await reportMemorial(memorial, body.reason);
      return json({ ok: true });
    }

    case "approveNote":
    case "hideNote": {
      const result = await setNoteStatus(
        memorial,
        viewer,
        String(body.noteId ?? ""),
        body.action === "approveNote" ? "approved" : "hidden",
      );
      return result.ok ? json(result) : fail(result.error);
    }

    case "reminders": {
      const result = await setReminders(memorial, viewer, body.kinds);
      return result.ok ? json(result) : fail(result.error);
    }

    case "close":
    case "reopen": {
      const result = await setMemorialStatus(memorial, viewer, body.action === "close" ? "closed" : "open");
      return result.ok ? json(result) : fail(result.error);
    }

    case "another": {
      const result = await startAnotherKhatam(memorial, viewer);
      return result.ok ? json({ ok: true, state: await getState(memorial, viewer) }) : fail(result.error);
    }

    case "sadaqah": {
      const result = await setSadaqahLink(memorial, viewer, body.url);
      return result.ok ? json(result) : fail(result.error);
    }

    case "join": {
      const result = await acceptOrganiserInvite(memorial, viewer, body.token);
      return result.ok ? json(result) : fail(result.error);
    }

    case "delete": {
      const result = await deleteMemorial(memorial, viewer);
      return result.ok ? json(result) : fail(result.error);
    }

    default:
      return fail("invalid");
  }
}
