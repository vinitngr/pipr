"use client";

import { useMemo } from "react";
import { Download, ExternalLink, Files, FolderOpen, Trash2, Upload } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/layout/EmptyState";
import { useFiles } from "@/lib/hooks/useFiles";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { downloadBytes, openBytes } from "@/lib/utils/download";
import { fmtBytes, formatRelative } from "@/lib/utils/format";
import { useRef } from "react";

export default function FilesPage() {
  const { t } = useI18n();
  const { files, upload, remove, clear } = useFiles();
  const inputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof files>();
    for (const file of files) {
      const key = file.kind;
      const list = map.get(key) ?? [];
      list.push(file);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [files]);

  return (
    <PageContainer>
      <PageHeader
        title={t("files.title")}
        description={t("files.subtitle")}
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              <Upload />
              {t("files.upload")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void clear()}
              disabled={!files.length}
            >
              <Trash2 />
              {t("files.clear")}
            </Button>
            <input
              ref={inputRef}
              type="file"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file, "upload");
                event.target.value = "";
              }}
            />
          </div>
        }
      />

      {files.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title={t("files.emptyTitle")}
          description={t("files.emptyDesc")}
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([kind, list]) => (
            <section key={kind}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {kind === "pdf"
                  ? t("files.groupPdfs")
                  : kind === "image"
                    ? t("files.groupImages")
                    : t("files.groupFiles")}
                <span className="ml-2 rounded bg-muted px-1 font-mono text-[10px]">{list.length}</span>
              </h2>
              <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                {list.map((file) => (
                  <li
                    key={file.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm"
                  >
                    <span className="flex size-7 items-center justify-center rounded border border-border bg-muted/50 text-muted-foreground">
                      <Files className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{file.name}</div>
                      <div className="truncate font-mono text-[11px] text-muted-foreground">
                        {fmtBytes(file.size)} · {file.source} · {formatRelative(file.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openBytes(file.bytes, file.mime)}
                        aria-label={t("files.open")}
                      >
                        <ExternalLink />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => downloadBytes(file.bytes, file.name, file.mime)}
                        aria-label={t("files.download")}
                      >
                        <Download />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void remove(file.id)}
                        aria-label={t("files.remove")}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
