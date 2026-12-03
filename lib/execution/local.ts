import type {
  ExecutionDriver,
  ExecutionListener,
  RunRequest,
  RunResult,
} from "@/lib/tools/types";
import { runToolById } from "@/lib/engine/runTool";

export class LocalExecutionDriver implements ExecutionDriver {
  async runTool(
    request: RunRequest,
    onEvent?: ExecutionListener
  ): Promise<RunResult> {
    if (!request.toolId) throw new Error("Missing tool id");
    return runToolById(
      request.toolId,
      request.inputs,
      request.params,
      onEvent
    );
  }

  async runWorkflow(
    request: RunRequest,
    onEvent?: ExecutionListener
  ): Promise<RunResult> {
    if (!request.workflowId) throw new Error("Missing workflow id");
    return runToolById(
      `wf:${request.workflowId}`,
      request.inputs,
      request.params,
      onEvent,
      request.nodeOverrides
    );
  }
}
