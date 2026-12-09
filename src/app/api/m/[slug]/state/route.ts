import { fail, json, loadMemorial } from "@/lib/http";
import { getState } from "@/lib/memorial";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const found = await loadMemorial(params.slug);
  if (!found) {
    return fail("not_found");
  }

  return json(await getState(found.memorial, found.viewer));
}
