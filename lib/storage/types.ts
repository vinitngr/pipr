import type {
  RunRecord,
  SavedItem,
  StoredFile,
  StoredWorkflow,
} from "@/lib/types";

export interface WorkflowRepository {
  list(): Promise<StoredWorkflow[]>;
  get(id: string): Promise<StoredWorkflow | undefined>;
  put(workflow: StoredWorkflow): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface FileRepository {
  list(): Promise<StoredFile[]>;
  get(id: string): Promise<StoredFile | undefined>;
  put(file: StoredFile): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface RunRepository {
  list(limit?: number): Promise<RunRecord[]>;
  get(id: string): Promise<RunRecord | undefined>;
  add(run: RunRecord): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface SavedRepository {
  list(): Promise<SavedItem[]>;
  add(item: SavedItem): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface KeyValueRepository {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface StorageDriver {
  workflows: WorkflowRepository;
  files: FileRepository;
  runs: RunRepository;
  saved: SavedRepository;
  kv: KeyValueRepository;
}
