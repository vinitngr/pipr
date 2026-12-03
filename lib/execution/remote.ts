import type {
  ExecutionDriver,
  ExecutionListener,
  RunRequest,
  RunResult,
} from "@/lib/tools/types";

/**
 * Cloud execution placeholder. Implement `POST /api/execute` and this class,
 * then set NEXT_PUBLIC_PIPR_EXECUTION=remote. Never selected by default.
 */
export class RemoteExecutionDriver implements ExecutionDriver {
  async runTool(
    _request: RunRequest,
    _onEvent?: ExecutionListener
  ): Promise<RunResult> {
    throw new Error(
      "Remote execution is not configured in this build. Set NEXT_PUBLIC_PIPR_EXECUTION=local."
    );
  }

  async runWorkflow(
    _request: RunRequest,
    _onEvent?: ExecutionListener
  ): Promise<RunResult> {
    throw new Error(
      "Remote execution is not configured in this build. Set NEXT_PUBLIC_PIPR_EXECUTION=local."
    );
  }
}
