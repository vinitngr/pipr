"use client";

import { useEffect, useState } from "react";
import { CloudUpload, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/lib/hooks/useSession";
import { useCommunityEnabled } from "@/lib/hooks/useCommunity";
import { communityLimits, MAX_DOCS_LENGTH } from "@/lib/server/limits";
import type { StoredWorkflow } from "@/lib/types";
import { cn } from "@/lib/utils";

export const PUBLISH_CATEGORIES = [
  "pdf",
  "generators",
  "text",
  "files",
  "security",
  "ai",
  "other",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  pdf: "PDF",
  generators: "Generators",
  text: "Text & data",
  files: "Files",
  security: "Security",
  ai: "AI",
  other: "Other",
};

export function PublishDialog({
  open,
  onOpenChange,
  workflow,
  initialServerId,
  onPublished,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workflow: StoredWorkflow;
  /** Community id when this workflow was already published. */
  initialServerId?: string | null;
  onPublished: (serverId: string, visibility: "public" | "private", docs: string) => void;
}) {
  const { user } = useSession();
  const communityEnabled = useCommunityEnabled();
  const [title, setTitle] = useState(workflow.name);
  const [description, setDescription] = useState(workflow.desc);
  const [docs, setDocs] = useState(workflow.docs ?? "");
  const [category, setCategory] = useState("other");
  const [tagsRaw, setTagsRaw] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(workflow.name);
    setDescription(workflow.desc);
    setDocs(workflow.docs ?? "");
  }, [open, workflow.name, workflow.desc, workflow.docs]);

  if (!communityEnabled) return null;

  const sizeKb = open
    ? Math.round(
        JSON.stringify({ nodes: workflow.nodes, edges: workflow.edges }).length / 102.4
      ) / 10
    : 0;
  const overLimit = sizeKb > communityLimits.maxWorkflowKb;

  const publish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const tags = tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5);
      const res = await fetch("/api/community/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          docs,
          category,
          tags,
          coverUrl,
          visibility: isPublic ? "public" : "private",
          workflow: { nodes: workflow.nodes, edges: workflow.edges },
          serverId: initialServerId ?? workflow.publishedId ?? undefined,
          forkedFrom: workflow.forkedFrom?.id,
        }),
      });
      const data = (await res.json()) as { error?: string; workflow?: { id: string } };
      if (!res.ok || !data.workflow) {
        toast.error(data.error ?? "Publishing failed");
        return;
      }
      onPublished(data.workflow.id, isPublic ? "public" : "private", docs);
      toast.success(
        isPublic ? "Published to Community" : "Saved privately — synced to your account"
      );
      onOpenChange(false);
    } catch {
      toast.error("Publishing failed — is the server reachable?");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {initialServerId || workflow.publishedId ? "Update published workflow" : "Publish to Community"}
          </DialogTitle>
          <DialogDescription>
            {isPublic
              ? "Everyone can find, fork and run this workflow. You can switch it to private anytime."
              : "Only your account can see this — it still syncs across your machines."}
          </DialogDescription>
        </DialogHeader>

        {user ? (
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="pub-title">Title</Label>
              <Input
                id="pub-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pub-desc">Description</Label>
              <Textarea
                id="pub-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this workflow do?"
                maxLength={600}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pub-docs">
                Details — Markdown, optional ({docs.length}/{MAX_DOCS_LENGTH})
              </Label>
              <Textarea
                id="pub-docs"
                rows={5}
                value={docs}
                onChange={(e) => setDocs(e.target.value)}
                placeholder={"## How it works\n- Paste one PDF per input\n- Get a merged PDF out"}
                maxLength={MAX_DOCS_LENGTH}
                className="font-mono text-[12px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Category</Label>
                <Select value={category} onValueChange={(next) => { if (next !== null) setCategory(next); }}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PUBLISH_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pub-tags">Tags (comma separated)</Label>
                <Input
                  id="pub-tags"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="invoice, pdf, billing"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pub-cover">Cover image URL (optional)</Label>
              <Input
                id="pub-cover"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>
            <div className="flex h-10 items-center justify-between gap-3 rounded-md border border-input bg-background/40 px-3 dark:bg-input/10">
              <Label htmlFor="pub-visibility" className="cursor-pointer text-[13px] font-normal">
                Public
              </Label>
              <Switch
                id="pub-visibility"
                checked={isPublic}
                onCheckedChange={setIsPublic}
              />
            </div>
            <p
              className={cn(
                "text-[11px] text-muted-foreground",
                overLimit && "text-destructive"
              )}
            >
              {sizeKb} KB of max {communityLimits.maxWorkflowKb} KB ·{" "}
              {workflow.nodes.length} nodes
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Sign in with GitHub to publish. Nothing is sent anywhere until you do.
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={publish}
            disabled={busy || !user || overLimit || title.trim().length < 3}
          >
            {busy ? <LoaderCircle className="animate-spin" /> : <CloudUpload />}
            {initialServerId || workflow.publishedId ? "Update" : "Publish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
