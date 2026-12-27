"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LoyaltyRecord, Order, Product } from "../types";
import { api } from "./api";

/** Poll + refetch on tab focus, so menu edits in /admin show up quickly. */
export function usePolling<T>(fetcher: (() => Promise<T>) | null, intervalMs: number, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const ref = useRef(fetcher);
  ref.current = fetcher;

  const reload = useCallback(async () => {
    if (!ref.current) return;
    try {
      const d = await ref.current();
      setData(d);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!fetcher) return;
    setLoading(true);
    reload();
    const t = setInterval(reload, intervalMs);
    const onFocus = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, !!fetcher, ...deps]);

  return { data, error, loading, reload, setData };
}

export function useMenu() {
  return usePolling(() => api<{ products: Product[] }>("/api/menu").then((r) => r.products), 20000);
}

export function useLoyalty(token: string | null | undefined) {
  return usePolling(
    token ? () => api<{ loyalty: LoyaltyRecord[] }>("/api/loyalty", { token }).then((r) => r.loyalty) : null,
    30000,
    [token]
  );
}

export function useOrders(token: string | null | undefined, intervalMs = 15000) {
  return usePolling(
    token ? () => api<{ orders: Order[] }>("/api/orders", { token }).then((r) => r.orders) : null,
    intervalMs,
    [token]
  );
}
