import { useEffect, useState } from "react";
import { manifestSchema, readPublishedSnapshot, verifySnapshot, type Environment, type PublishedEntry } from "./public-snapshot.mts";

const pollInterval = 30_000;
type Status = "checking" | "current" | "retained" | "unavailable";

export function usePublication(environment: Environment) {
  const [entry, setEntry] = useState<PublishedEntry | null>(null);
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    const root = new URL("./", window.location.href);
    const cacheKey = `leonida:published:${root.pathname}:${environment}`;
    const lifetime = new AbortController();
    let current: PublishedEntry | null = null;
    let pending = false;

    function saveCache(next: PublishedEntry, bytes: ArrayBuffer) {
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) ?? "null");
        const prior = manifestSchema.safeParse(cached?.manifest);
        if (prior.success && prior.data.environment === environment && prior.data.revision > next.manifest.revision) return;
        localStorage.setItem(cacheKey, JSON.stringify({
          manifest: next.manifest, text: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes),
        }));
      } catch {
        // The verified revision is still available for this page when storage is full or disabled.
      }
    }

    async function poll() {
      if (pending || lifetime.signal.aborted || document.hidden) return;
      pending = true;
      try {
        const next = await readPublishedSnapshot({
          root, environment, current: current?.manifest ?? null,
          signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15_000)]),
        });
        if (lifetime.signal.aborted) return;
        if (next) {
          current = next;
          setEntry(next);
          saveCache(next, next.bytes);
        }
        setStatus("current");
      } catch {
        if (!lifetime.signal.aborted) setStatus(current ? "retained" : "unavailable");
      } finally {
        pending = false;
      }
    }

    async function start() {
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) ?? "null");
        if (cached && typeof cached.text === "string") {
          const manifest = manifestSchema.parse(cached.manifest);
          if (manifest.environment === environment) {
            const verified = await verifySnapshot(manifest, new TextEncoder().encode(cached.text).buffer);
            if (lifetime.signal.aborted) return;
            current = verified;
            setEntry(verified);
            setStatus("retained");
          }
        }
      } catch {
        // A missing or invalid cache is replaced only after a successful remote check.
      }
      if (lifetime.signal.aborted) return;
      document.addEventListener("visibilitychange", poll);
      window.addEventListener("online", poll);
      timer = window.setInterval(poll, pollInterval);
      void poll();
    }

    let timer: number | undefined;
    void start();
    return () => {
      lifetime.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [environment]);

  return { entry, status };
}
