"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CloudUpload, GitFork, LogOut, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { LinkButton } from "@/components/ui/link-button";
import { useSession } from "@/lib/hooks/useSession";
import { useWorkflows } from "@/lib/hooks/useWorkflows";
import { importCommunityWorkflow, type CommunityWorkflow } from "@/lib/community/import";
import { formatRelative } from "@/lib/utils/format";

export default function ProfilePage() {
  const { user, ready, signOut } = useSession();
  const { workflows, ready: workflowsReady, save } = useWorkflows();

  const [mine, setMine] = useState<CommunityWorkflow[] | undefined>();
  const [notConfigured, setNotConfigured] = useState(false);

  useEffect(() => {
    if (!user) {
      setMine(undefined);
      return;
    }
    void (async () => {
      try {
        const res = await fetch("/api/community/workflows?mine=1");
        if (res.status === 503) {
          setNotConfigured(true);
          setMine([]);
          return;
        }
        const data = (await res.json()) as { workflows?: CommunityWorkflow[] };
        setMine(data.workflows ?? []);
      } catch {
        setNotConfigured(true);
        setMine([]);
      }
    })();
  }, [user]);

  if (!ready) return null;

  if (!user) {
    return (
      <PageContainer>
        <PageHeader title="Profile" description="Your account and published workflows." />
        <EmptyState
          icon={User}
          title="Sign in to publish"
          description="A GitHub account is only needed to publish workflows — everything else stays on this device. Sign in and your published workflows sync across machines."
          action={
            <LinkButton href="/api/auth/github?next=/profile" size="sm">
              <LogOut /> Sign in with GitHub
            </LinkButton>
          }
        />
      </PageContainer>
    );
  }

  const setVisibility = async (id: string, isPublic: boolean) => {
    const res = await fetch(`/api/community/workflows/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: isPublic ? "public" : "private" }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      toast.error(data.error ?? "Update failed");
      return;
    }
    setMine((prev) =>
      prev?.map((w) => (w.id === id ? { ...w, isPublic } : w))
    );
    toast.success(isPublic ? "Now public" : "Now private");
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/community/workflows/${id}`, { method: "DELETE" });
    const data = (await res.json()) as { error?: string; blocked?: boolean };
    if (!res.ok) {
      toast.error(data.error ?? "Delete failed");
      return;
    }
    if (data.blocked) {
      toast.error("Too many deletions — this account is now blocked from publishing.");
    } else {
      toast.success("Deleted from Community");
    }
    setMine((prev) => prev?.filter((w) => w.id !== id));
  };

  const addToDevice = async (item: CommunityWorkflow) => {
    if (!item.data) return;
    const existing = workflows.find(
      (w) => w.publishedId === item.id || w.forkedFrom?.id === item.id
    );
    if (existing) {
      toast.info("Already on this device", {
        action: {
          label: "Open",
          onClick: () => (window.location.href = `/workflows/${existing.id}/edit`),
        },
      });
      return;
    }
    const imported = importCommunityWorkflow(item, { asOwner: true });
    if (!imported.ok) {
      toast.error(imported.error);
      return;
    }
    await save(imported.workflow);
    toast.success("Added to this device");
  };

  return (
    <PageContainer>
      <PageHeader title="Profile" description="Your account, workflows and published snapshots." />

      <div className="mb-6 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={user.avatar || "/file.svg"}
          alt={user.login}
          referrerPolicy="no-referrer"
          className="size-12 rounded-full border border-border object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user.name || user.login}</p>
          <p className="truncate text-xs text-muted-foreground">@{user.login}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut />
          Sign out
        </Button>
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold">Published &amp; synced</h2>
        {notConfigured ? (
          <p className="text-sm text-muted-foreground">
            Community isn&apos;t set up on this instance — add DATABASE_URL to .env.
          </p>
        ) : mine === undefined ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : mine.length ? (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {mine.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/community/${item.id}`}
                    className="block truncate text-sm font-medium hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.isPublic ? "Public" : "Private"} · updated{" "}
                    {formatRelative(new Date(item.updatedAt).getTime())}
                    {item.forkedFromId ? " · fork" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {item.isPublic ? "Public" : "Private"}
                  </span>
                  <Switch
                    checked={item.isPublic}
                    onCheckedChange={(value) => void setVisibility(item.id, value)}
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete from Community"
                    onClick={() => void remove(item.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing published yet — open one of your workflows below and hit Publish.
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Your workflows on this device</h2>
        {!workflowsReady ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : workflows.length ? (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {workflows
              .slice()
              .sort((a, b) => b.updatedAt - a.updatedAt)
              .map((workflow) => (
                <li key={workflow.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/workflows/${workflow.id}/edit`}
                      className="block truncate text-sm font-medium hover:underline"
                    >
                      {workflow.name}
                    </Link>
                    <p className="flex items-center gap-2 truncate text-xs text-muted-foreground">
                      {workflow.publishedId ? (
                        <span className="inline-flex items-center gap-1">
                          <CloudUpload className="size-3" /> Published
                        </span>
                      ) : null}
                      {workflow.forkedFrom ? (
                        <span className="inline-flex items-center gap-1">
                          <GitFork className="size-3" /> Forked
                          {workflow.forkedFrom.author
                            ? ` from @${workflow.forkedFrom.author}`
                            : ""}
                        </span>
                      ) : null}
                      {!workflow.publishedId && !workflow.forkedFrom ? "Local" : null}
                    </p>
                  </div>
                  <Link
                    href={`/workflows/${workflow.id}/edit`}
                    className="shrink-0 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Edit
                  </Link>
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No workflows on this device yet.</p>
        )}
      </section>
    </PageContainer>
  );
}
