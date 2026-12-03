"use client";

import { useState } from "react";
import { KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSecrets } from "@/lib/hooks/useSecrets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SecretsSettings() {
  const { secrets, ready, set, remove, clear } = useSecrets();
  const [name, setName] = useState("");
  const [value, setValue] = useState("");

  const names = Object.keys(secrets).sort();

  const add = () => {
    const key = name.trim();
    const secret = value.trim();
    if (!key || !secret) {
      toast.error("Add both a name and a value");
      return;
    }
    set(key, secret);
    setName("");
    setValue("");
    toast.success(`Saved “${key}” in this browser`);
  };

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-4">
      <div className="mb-1 flex items-center gap-2">
        <KeyRound className="size-3.5 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Secrets</h2>
        <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          {names.length}
        </span>
      </div>
      <p className="mb-3 inline-flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        Stored only in this browser (localStorage) — never uploaded, never saved
        inside a workflow file. API nodes reference secrets by name.
      </p>

      <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <div className="space-y-1">
          <Label className="text-[11px]">Name (key)</Label>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="geminiKey"
            className="h-9 font-mono text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Value</Label>
          <Input
            type="password"
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") add();
            }}
            placeholder="Paste the key"
            className="h-9 font-mono text-sm"
          />
        </div>
        <div className="flex items-end">
          <Button type="button" size="sm" onClick={add} className="h-9">
            <Plus />
            Save
          </Button>
        </div>
      </div>

      {ready && names.length ? (
        <ul className="divide-y divide-border/70 rounded-md border border-border/60">
          {names.map((key) => (
            <li key={key} className="flex items-center gap-2 px-3 py-2">
              <span className="font-mono text-xs font-medium">{key}</span>
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                ••••••••
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="ml-auto"
                aria-label={`Remove ${key}`}
                onClick={() => {
                  remove(key);
                  toast.success(`Removed “${key}”`);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">
          No secrets saved yet. Workflows that use a Secret node will ask for one.
        </p>
      )}

      {names.length ? (
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              clear();
              toast.success("Cleared all secrets");
            }}
          >
            <Trash2 />
            Clear all
          </Button>
        </div>
      ) : null}
    </section>
  );
}
