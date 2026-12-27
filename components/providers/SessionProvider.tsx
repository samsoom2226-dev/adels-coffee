"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { PublicShop } from "@/lib/types";

export interface StoredSession {
  token: string;
  shop: PublicShop;
}

interface Ctx {
  ready: boolean;
  session: StoredSession | null;
  recent: StoredSession[];
  signIn: (s: StoredSession) => void;
  /** "Switch shop": leave without revoking, so the shop stays in the quick-switch list. */
  leave: () => void;
  /** Full sign out: revoke token on server and forget this shop on the device. */
  signOut: () => Promise<void>;
  updateShop: (shop: PublicShop) => void;
}

const SessionCtx = createContext<Ctx | null>(null);
const KEY = "adels:session";
const RKEY = "adels:recent";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [recent, setRecent] = useState<StoredSession[]>([]);

  const writeRecent = useCallback((fn: (prev: StoredSession[]) => StoredSession[]) => {
    setRecent((prev) => {
      const next = fn(prev).slice(0, 5);
      localStorage.setItem(RKEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const writeSession = useCallback(
    (s: StoredSession | null) => {
      setSession(s);
      if (s) {
        localStorage.setItem(KEY, JSON.stringify(s));
        writeRecent((prev) => [s, ...prev.filter((x) => x.shop.id !== s.shop.id)]);
      } else localStorage.removeItem(KEY);
    },
    [writeRecent]
  );

  useEffect(() => {
    let stored: StoredSession | null = null;
    try {
      stored = JSON.parse(localStorage.getItem(KEY) || "null");
      setRecent(JSON.parse(localStorage.getItem(RKEY) || "[]"));
    } catch {
      /* ignore corrupted storage */
    }
    setSession(stored);
    setReady(true);
    if (stored) {
      const s = stored;
      api<{ shop: PublicShop }>("/api/me", { token: s.token })
        .then(({ shop }) => writeSession({ token: s.token, shop }))
        .catch((e) => {
          if (e.status === 401) {
            writeSession(null);
            writeRecent((prev) => prev.filter((x) => x.token !== s.token));
          }
        });
    }
  }, [writeSession, writeRecent]);

  const signOut = useCallback(async () => {
    if (session) {
      api("/api/auth/session", { method: "DELETE", token: session.token }).catch(() => {});
      const id = session.shop.id;
      writeRecent((prev) => prev.filter((x) => x.shop.id !== id));
    }
    setSession(null);
    localStorage.removeItem(KEY);
  }, [session, writeRecent]);

  const value: Ctx = {
    ready,
    session,
    recent,
    signIn: writeSession,
    leave: () => writeSession(null),
    signOut,
    updateShop: (shop) => session && writeSession({ ...session, shop }),
  };
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error("useSession outside provider");
  return ctx;
}
