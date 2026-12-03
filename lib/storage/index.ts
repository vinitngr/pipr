import { config } from "@/lib/config";
import type { StorageDriver } from "./types";
import { localStorageDriver } from "./local";
import { remoteStorageDriver } from "./remote";

let driver: StorageDriver | null = null;

export function getStorage(): StorageDriver {
  if (!driver) {
    driver =
      config.storage === "remote" ? remoteStorageDriver : localStorageDriver;
  }
  return driver;
}

export type {
  StorageDriver,
  WorkflowRepository,
  FileRepository,
  RunRepository,
  SavedRepository,
} from "./types";
