import { config } from "@/lib/config";
import type { ExecutionDriver } from "@/lib/tools/types";
import { LocalExecutionDriver } from "./local";
import { RemoteExecutionDriver } from "./remote";

let driver: ExecutionDriver | null = null;

export function getExecution(): ExecutionDriver {
  if (!driver) {
    driver =
      config.execution === "remote"
        ? new RemoteExecutionDriver()
        : new LocalExecutionDriver();
  }
  return driver;
}
