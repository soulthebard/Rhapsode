import type { SnapshotV3 } from "../domain/model";

const DB_VERSION = 1;
const STORE = "snapshots";
const SNAPSHOT_KEY = "current";
const FORMAT = "rhapsode-storage";

export type Revision = string | null | undefined;
export type StoredSnapshot = { readonly revision: Revision; readonly raw: unknown };

export class StorageConflict extends Error {
  constructor() {
    super("Another tab changed the saved data. Load the latest saved data, then repeat your action.");
  }
}

function unpack(raw: unknown): StoredSnapshot {
  if (typeof raw === "object" && raw !== null && "format" in raw && raw.format === FORMAT &&
      "revision" in raw && typeof raw.revision === "string" && raw.revision.length > 0) {
    return { revision: raw.revision, raw: "snapshot" in raw ? raw.snapshot ?? null : null };
  }
  return { revision: raw === undefined ? undefined : null, raw };
}

function openDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DB_VERSION);
    let blocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Another tab is blocking the Rhapsode database upgrade."));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

async function transact<T>(
  name: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, done: (result: T) => void, fail: (error: unknown) => void) => void,
): Promise<T> {
  const database = await openDatabase(name);
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode, mode === "readwrite" ? { durability: "strict" } : undefined);
      let result: T;
      let failure: unknown;
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Storage transaction aborted."));
      transaction.oncomplete = () => resolve(result);
      function abort(error: unknown) {
        failure = error;
        transaction.abort();
      }
      try {
        operation(transaction.objectStore(STORE), (value) => { result = value; }, abort);
      } catch (error) {
        abort(error);
      }
    });
  } finally {
    database.close();
  }
}

export function readSnapshot(databaseName: string): Promise<StoredSnapshot> {
  return transact(databaseName, "readonly", (store, done) => {
    const request = store.get(SNAPSHOT_KEY);
    request.onsuccess = () => done(unpack(request.result));
  });
}

export function writeSnapshot(databaseName: string, expected: Revision, snapshot: SnapshotV3): Promise<string> {
  const revision = crypto.randomUUID();
  return transact(databaseName, "readwrite", (store, done, fail) => {
    const read = store.get(SNAPSHOT_KEY);
    read.onsuccess = () => {
      if (unpack(read.result).revision !== expected) {
        fail(new StorageConflict());
        return;
      }
      try {
        const write = store.put({ format: FORMAT, revision, snapshot }, SNAPSHOT_KEY);
        write.onsuccess = () => done(revision);
      } catch (error) {
        fail(error);
      }
    };
  });
}
