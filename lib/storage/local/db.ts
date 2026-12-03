import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { config } from "@/lib/config";
import type { RunRecord, SavedItem, StoredFile, StoredWorkflow } from "@/lib/types";

interface PiprDatabase extends DBSchema {
  workflows: {
    key: string;
    value: StoredWorkflow;
  };
  files: {
    key: string;
    value: StoredFile;
    indexes: { createdAt: number };
  };
  runs: {
    key: string;
    value: RunRecord;
    indexes: { at: number };
  };
  saved: {
    key: string;
    value: SavedItem;
  };
  kv: {
    key: string;
    value: { key: string; value: unknown };
  };
}

let promise: Promise<IDBPDatabase<PiprDatabase>> | null = null;

export function getDb(): Promise<IDBPDatabase<PiprDatabase>> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("IndexedDB is only available in the browser")
    );
  }
  if (!promise) {
    promise = openDB<PiprDatabase>(config.dbName, config.dbVersion, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("workflows")) {
          db.createObjectStore("workflows", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("files")) {
          const store = db.createObjectStore("files", { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
        if (!db.objectStoreNames.contains("runs")) {
          const store = db.createObjectStore("runs", { keyPath: "id" });
          store.createIndex("at", "at");
        }
        if (!db.objectStoreNames.contains("saved")) {
          db.createObjectStore("saved", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("kv")) {
          db.createObjectStore("kv", { keyPath: "key" });
        }
      },
    });
  }
  return promise;
}
