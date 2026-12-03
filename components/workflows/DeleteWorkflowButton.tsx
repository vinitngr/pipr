"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWorkflows } from "@/lib/hooks/useWorkflows";

export function DeleteWorkflowButton({
  workflowId,
  workflowName,
  size = "sm",
  variant = "outline",
}: {
  workflowId: string;
  workflowName: string;
  size?: "sm" | "icon-sm";
  variant?: "outline" | "ghost";
}) {
  const router = useRouter();
  const { remove } = useWorkflows();
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    if (busy) return;
    const ok = window.confirm(
      `Delete “${workflowName}”? This permanently removes it from this browser.`
    );
    if (!ok) return;
    setBusy(true);
    try {
      await remove(workflowId);
      toast.success(`Deleted “${workflowName}”`);
      router.push("/workflows");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete workflow"
      );
      setBusy(false);
    }
  };

  if (size === "icon-sm") {
    return (
      <Button
        type="button"
        variant={variant}
        size="icon-sm"
        aria-label={`Delete “${workflowName}”`}
        onClick={onClick}
        disabled={busy}
        className="text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-4" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={busy}
    >
      <Trash2 className="size-3.5" />
      Delete
    </Button>
  );
}
