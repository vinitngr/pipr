import { config } from "@/lib/config";
import type { StoredWorkflow } from "@/lib/types";
import type {
  FileRepository,
  KeyValueRepository,
  RunRepository,
  SavedRepository,
  StorageDriver,
  WorkflowRepository,
} from "../types";
import { getDb } from "./db";
import { overflowRunIds } from "../prune";

const workflows: WorkflowRepository = {
  async list() {
    const db = await getDb();
    return db.getAll("workflows");
  },
  async get(id) {
    const db = await getDb();
    return db.get("workflows", id);
  },
  async put(workflow: StoredWorkflow) {
    const db = await getDb();
    await db.put("workflows", workflow);
  },
  async delete(id) {
    const db = await getDb();
    await db.delete("workflows", id);
  },
  async clear() {
    const db = await getDb();
    await db.clear("workflows");
  },
};

const files: FileRepository = {
  async list() {
    const db = await getDb();
    const values = await db.getAllFromIndex("files", "createdAt");
    return values.reverse();
  },
  async get(id) {
    const db = await getDb();
    return db.get("files", id);
  },
  async put(file) {
    const db = await getDb();
    await db.put("files", file);
  },
  async delete(id) {
    const db = await getDb();
    await db.delete("files", id);
  },
  async clear() {
    const db = await getDb();
    await db.clear("files");
  },
};

const runs: RunRepository = {
  async list(limit) {
    const db = await getDb();
    const values = await db.getAllFromIndex("runs", "at");
    const sorted = values.reverse();
    return typeof limit === "number" ? sorted.slice(0, limit) : sorted;
  },
  async get(id) {
    const db = await getDb();
    return db.get("runs", id);
  },
  async add(run) {
    const db = await getDb();
    const tx = db.transaction("runs", "readwrite");
    const store = tx.objectStore("runs");
    await store.put(run);
    const all = await store.getAll();
    for (const id of overflowRunIds(all, config.maxRuns)) {
      await store.delete(id);
    }
    await tx.done;
  },
  async delete(id) {
    const db = await getDb();
    await db.delete("runs", id);
  },
  async clear() {
    const db = await getDb();
    await db.clear("runs");
  },
};

const saved: SavedRepository = {
  async list() {
    const db = await getDb();
    return db.getAll("saved");
  },
  async add(item) {
    const db = await getDb();
    await db.put("saved", item);
  },
  async delete(id) {
    const db = await getDb();
    await db.delete("saved", id);
  },
  async clear() {
    const db = await getDb();
    await db.clear("saved");
  },
};

const kv: KeyValueRepository = {
  async get<T>(key: string) {
    const db = await getDb();
    const row = await db.get("kv", key);
    return row?.value as T | undefined;
  },
  async set(key, value) {
    const db = await getDb();
    await db.put("kv", { key, value });
  },
  async delete(key) {
    const db = await getDb();
    await db.delete("kv", key);
  },
};

export const localStorageDriver: StorageDriver = {
  workflows,
  files,
  runs,
  saved,
  kv,
};
