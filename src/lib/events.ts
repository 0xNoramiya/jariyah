import "server-only";

import postgres from "postgres";

import { getSql } from "@/lib/db";
import { getConfig } from "@/lib/env";

/**
 * Live updates: every change to a memorial issues a Postgres NOTIFY carrying
 * its id. Each server instance holds one LISTEN connection and fans the signal
 * out to the server-sent-event streams it is serving.
 */

const CHANNEL = "jariyah_memorial";

type Listener = () => void;

const globalForEvents = globalThis as unknown as {
  jariyahListenSql?: ReturnType<typeof postgres>;
  jariyahListeners?: Map<string, Set<Listener>>;
  jariyahListening?: Promise<unknown>;
};

/**
 * Where to LISTEN. Behind a connection pooler (as on Neon) a notification
 * never arrives, so the listener takes the direct connection when the
 * environment names one. Everything else stays on the shared pool.
 */
const listenSql = (): ReturnType<typeof postgres> => {
  const { databaseListenUrl, databaseUrl } = getConfig();
  if (databaseListenUrl === databaseUrl) {
    return getSql();
  }

  return (globalForEvents.jariyahListenSql ??= postgres(databaseListenUrl, { max: 1, onnotice: () => {} }));
};

const listeners = (globalForEvents.jariyahListeners ??= new Map());

const ensureListening = (): Promise<unknown> => {
  globalForEvents.jariyahListening ??= listenSql()
    .listen(CHANNEL, (memorialId) => {
      listeners.get(memorialId)?.forEach((listener: Listener) => {
        try {
          listener();
        } catch {
          /* a closed stream; it unsubscribes itself */
        }
      });
    })
    .catch((error) => {
      globalForEvents.jariyahListening = undefined;
      throw error;
    });

  return globalForEvents.jariyahListening;
};

export const subscribe = async (
  memorialId: string,
  listener: Listener,
): Promise<() => void> => {
  await ensureListening();

  const set = listeners.get(memorialId) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(memorialId, set);

  return () => {
    set.delete(listener);
    if (set.size === 0) {
      listeners.delete(memorialId);
    }
  };
};

export const notifyMemorial = async (memorialId: string): Promise<void> => {
  await getSql()`select pg_notify(${CHANNEL}, ${memorialId})`;
};
