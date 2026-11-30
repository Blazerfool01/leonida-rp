import { applyCommand, type Command, type Snapshot } from "./model";
import { seedWorkspace } from "./seed";
import type { Environment } from "./public-snapshot.mts";

type SavedWorkspace = Snapshot & { lastMutation: string };

export class WorkspaceConflict extends Error {
  constructor(public readonly snapshot: Snapshot) {
    super("The journal changed in another tab. Review the latest state and retry.");
  }
}

function openJournal() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("leonida-two-lives-pages", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspaces");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The browser journal could not be opened."));
  });
}

async function readOrWrite<T>(
  environment: Environment, mode: IDBTransactionMode,
  action: (entry: SavedWorkspace | undefined, store: IDBObjectStore, key: string) => T,
): Promise<T> {
  const db = await openJournal();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("workspaces", mode);
      const store = transaction.objectStore("workspaces");
      // An account can host several Pages projects on one origin.
      const pathname = new URL("./", window.location.href).pathname;
      const key = environment === "canonical" ? pathname : `leonida:sandbox:${pathname}`;
      const request = store.get(key);
      let result: T;
      let error: unknown;
      request.onsuccess = () => {
        try {
          result = action(request.result as SavedWorkspace | undefined, store, key);
        } catch (cause) {
          error = cause;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(error ?? transaction.error ?? new Error("The browser journal could not be saved."));
    });
  } finally {
    db.close();
  }
}

const snapshotOf = (environment: Environment, entry?: SavedWorkspace): Snapshot => ({
  revision: entry?.revision ?? 0,
  workspace: entry?.workspace ?? seedWorkspace(environment),
});

export function loadWorkspace(environment: Environment) {
  return readOrWrite(environment, "readonly", entry => snapshotOf(environment, entry));
}

export function saveWorkspace(environment: Environment, id: string, revision: number, command: Command) {
  return readOrWrite(environment, "readwrite", (entry, store, key) => {
    const before = snapshotOf(environment, entry);
    if (entry?.lastMutation === id) return before;
    if (before.revision !== revision) throw new WorkspaceConflict(before);
    const after: Snapshot = {
      revision: revision + 1,
      workspace: applyCommand(before.workspace, command, id, new Date().toISOString()),
    };
    store.put({ ...after, lastMutation: id } satisfies SavedWorkspace, key);
    return after;
  });
}
