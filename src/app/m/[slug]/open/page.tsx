import type { Metadata } from "next";

import MemorialPage from "../page";

export const dynamic = "force-dynamic";

// The same memorial page, reached from the "parts still open" message so that
// the link preview shows how many parts are waiting for a reader.
export const metadata: Metadata = { robots: { follow: false, index: false } };

export default MemorialPage;
