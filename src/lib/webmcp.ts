"use client";

import { useEffect, useRef } from "react";

/**
 * WebMCP: a page can offer an assistant working in the reader's own browser a
 * few named actions, in place of guessing at buttons. Only browsers that have
 * `document.modelContext` see them; everywhere else this does nothing.
 *
 * A tool here may fill in a form or open a sheet. It never submits one: what
 * is saved is still what a person confirmed with their own tap.
 */
export interface PageTool {
  annotations?: { readOnlyHint?: boolean };
  description: string;
  execute: (input: Record<string, unknown>) => unknown;
  inputSchema: Record<string, unknown>;
  name: string;
}

interface ModelContext {
  registerTool: (tool: PageTool, options?: { signal?: AbortSignal }) => unknown;
}

export const usePageTool = (tool: PageTool): void => {
  // The page's latest state without registering the tool again on every render.
  const latest = useRef(tool);
  latest.current = tool;

  useEffect(() => {
    const context = (document as unknown as { modelContext?: ModelContext }).modelContext;
    if (typeof context?.registerTool !== "function") {
      return;
    }

    const controller = new AbortController();
    const { annotations, description, inputSchema, name } = latest.current;
    try {
      Promise.resolve(
        context.registerTool(
          { annotations, description, execute: (input) => latest.current.execute(input ?? {}), inputSchema, name },
          { signal: controller.signal },
        ),
      ).catch(() => {
        /* Already registered, or the browser declined. */
      });
    } catch {
      /* The same. */
    }

    return () => controller.abort();
  }, []);
};
