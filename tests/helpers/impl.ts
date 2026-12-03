import type { ParamValue, Value } from "@/lib/types";

type ToolImpl = (
  inputs: Record<string, Value>,
  params: Record<string, ParamValue>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  context?: any
) => Promise<Record<string, Value>>;

/** Call a tool implementation directly with loosely typed test data. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function runImpl(
  impl: ToolImpl,
  inputs: Record<string, unknown> = {},
  params: Record<string, unknown> = {},
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  context?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> {
  return impl(
    inputs as Record<string, Value>,
    params as Record<string, ParamValue>,
    context
  );
}
