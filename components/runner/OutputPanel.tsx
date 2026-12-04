"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  FileText,
  FolderDown,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { BinaryValue, StoredFile, Value } from "@/lib/types";
import { asText, isBinary } from "@/lib/engine/values";
import { useFiles } from "@/lib/hooks/useFiles";
import { copyText, downloadBytes, openBytes } from "@/lib/utils/download";
import { fmtBytes } from "@/lib/utils/format";
import { makeZip } from "@/lib/utils/zip";
import { previewDocument } from "@/lib/utils/preview";
import { uid } from "@/lib/utils/id";
import { getPdfPageCount } from "@/lib/pdf/thumbnails";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

function storedFrom(value: BinaryValue, source: string): StoredFile {
  return {
    id: uid(12),
    kind: value.kind,
    name: value.name,
    mime: value.mime,
    size: value.bytes.length,
    bytes: value.bytes,
    createdAt: Date.now(),
    source,
  };
}

function looksLikeHtml(key: string, text: string): boolean {
  if (key.toLowerCase().includes("html")) return true;
  const trimmed = text.trim();
  return trimmed.startsWith("<") && /<\/[a-z][\s\S]*>/i.test(trimmed);
}

const KIND_STYLE: Record<string, string> = {
  pdf: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  image: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  file: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

/** Tiny async page counter for PDF rows. */
function PdfPages({ file }: { file: BinaryValue }) {
  const [pages, setPages] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    if (file.kind !== "pdf") return;
    getPdfPageCount(file.bytes)
      .then((count) => {
        if (alive) setPages(count);
      })
      .catch(() => {
        // page count is cosmetic — ignore failures
      });
    return () => {
      alive = false;
    };
  }, [file]);
  if (pages === null) return null;
  return (
    <span className="rounded border border-border bg-background px-1.5 py-px font-mono text-[10px] text-muted-foreground">
      {pages} page{pages === 1 ? "" : "s"}
    </span>
  );
}

function FileRow({
  file,
  source,
  showPreview,
  onTogglePreview,
}: {
  file: BinaryValue;
  source: string;
  showPreview: boolean;
  onTogglePreview: () => void;
}) {
  const { t } = useI18n();
  const { add } = useFiles();
  const [saving, setSaving] = useState(false);
  const canPreview = file.kind === "pdf" || file.kind === "image";
  const chip = KIND_STYLE[file.kind] ?? KIND_STYLE.file;

  return (
    <li className="flex flex-wrap items-center gap-3 px-3.5 py-3">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-md border",
          chip
        )}
      >
        {file.kind === "image" ? (
          <ImageIcon className="size-4" />
        ) : (
          <FileText className="size-4" />
        )}
      </span>
      <div className="min-w-40 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="min-w-0 truncate text-sm font-medium"
            title={file.name}
          >
            {file.name}
          </span>
          <PdfPages file={file} />
        </div>
        <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
          {file.kind.toUpperCase()} · {fmtBytes(file.bytes.length)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {canPreview ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onTogglePreview}
            aria-pressed={showPreview}
          >
            {showPreview ? <EyeOff /> : <Eye />}
            {showPreview ? t("common.hide") : t("common.preview")}
          </Button>
        ) : null}
        {canPreview ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openBytes(file.bytes, file.mime)}
          >
            <ExternalLink />
            {t("common.open")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await add(storedFrom(file, source));
              toast.success(t("runner.saveToFiles"));
            } finally {
              setSaving(false);
            }
          }}
        >
          <FolderDown />
          {t("runner.saveToFiles")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => downloadBytes(file.bytes, file.name, file.mime)}
        >
          <Download />
          {t("common.download")}
        </Button>
      </div>
      {showPreview && canPreview ? (
        <div className="dot-grid w-full rounded-md border border-border/70 p-4">
          <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-sm bg-white shadow-[0_12px_40px_-14px_rgba(0,0,0,0.4)] ring-1 ring-black/5">
            <BinaryPreview file={file} />
          </div>
        </div>
      ) : null}
    </li>
  );
}

function BinaryPreview({ file }: { file: BinaryValue }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mime });
    const nextUrl = URL.createObjectURL(blob);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);

  if (!url) return null;

  if (file.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={file.name}
        className="max-h-[560px] w-full object-contain"
      />
    );
  }

  if (file.mime.startsWith("video/")) {
    return <video src={url} controls className="max-h-[560px] w-full bg-black" />;
  }

  if (file.mime.startsWith("audio/")) {
    return <audio src={url} controls className="w-full px-4 py-6" />;
  }

  const asText =
    file.mime.startsWith("text/") ||
    /\b(json|xml|javascript|csv|yaml|svg)\b/i.test(file.mime) ||
    /\.(txt|md|json|csv|xml|ya?ml|html?|js|ts|css|log)$/i.test(file.name);
  if (asText) {
    let decoded = "";
    try {
      decoded = new TextDecoder().decode(file.bytes).slice(0, 200_000);
    } catch {
      decoded = "";
    }
    if (decoded) {
      return (
        <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words bg-background p-4 font-mono text-xs leading-6">
          {decoded}
        </pre>
      );
    }
  }

  return <iframe src={url} title={file.name} className="h-[560px] w-full bg-white" />;
}

function HtmlOutput({ keyName, text }: { keyName: string; text: string }) {
  return <LiveHtmlPreview html={text} title={keyName || "HTML"} />;
}

/** Studio-style HTML preview card with Preview / Source tabs. */
export function LiveHtmlPreview({
  html,
  title = "HTML",
  className,
}: {
  html: string;
  title?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const [view, setView] = useState<"preview" | "source">("preview");

  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card",
        className
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-2.5 py-2">
        <div className="flex items-center gap-1">
          <TabButton
            active={view === "preview"}
            onClick={() => setView("preview")}
            label={`${title} ${t("common.preview")}`}
          />
          <TabButton
            active={view === "source"}
            onClick={() => setView("source")}
            icon={<Code2 className="size-3.5" />}
            label={t("runner.htmlSource")}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={async () => {
            await copyText(html);
            toast.success(t("common.copied"));
          }}
        >
          <Copy />
          {t("runner.copyHtml")}
        </Button>
      </header>
      {view === "preview" ? (
        <div className="dot-grid flex min-h-[420px] justify-center p-5 sm:p-7">
          <div className="h-fit w-full max-w-[600px] overflow-hidden rounded-sm bg-white shadow-[0_14px_44px_-16px_rgba(0,0,0,0.4)] ring-1 ring-black/5">
            <iframe
              title={`Preview ${title}`}
              srcDoc={previewDocument(html)}
              sandbox="allow-same-origin allow-modals"
              className="h-[480px] w-full bg-white"
            />
          </div>
        </div>
      ) : (
        <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words bg-background p-4 font-mono text-xs leading-6">
          {html}
        </pre>
      )}
    </section>
  );
}

function TabButton({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
        active
          ? "border border-border bg-background text-foreground shadow-sm"
          : "border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export function OutputPanel({
  outputs,
  source,
}: {
  outputs: Record<string, Value>;
  source: string;
}) {
  const { t } = useI18n();
  const { add } = useFiles();
  const [hiddenPreviews, setHiddenPreviews] = useState<Record<string, boolean>>({});

  const entries = Object.entries(outputs);

  // Single HTML/text output gets the studio card with preview/source tabs.
  const htmlEntry = useMemo(() => {
    if (entries.length !== 1) return null;
    const [key, value] = entries[0];
    if (Array.isArray(value) || isBinary(value)) return null;
    const text = asText(value);
    return looksLikeHtml(key, text) ? { key, text } : null;
  }, [entries]);

  if (!entries.length) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
        {t("runner.empty")}
      </div>
    );
  }

  if (htmlEntry) {
    return <HtmlOutput keyName={htmlEntry.key} text={htmlEntry.text} />;
  }

  return (
    <div className="space-y-3">
      {entries.map(([key, value]) => {
        const items = Array.isArray(value) ? value : [value];
        const binaries = items.filter(isBinary);
        const allBinary = items.length > 0 && binaries.length === items.length;

        if (!allBinary) {
          return (
            <section
              key={key}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <header className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
                <span className="font-mono text-[12px] font-medium text-muted-foreground">
                  {key}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await add({
                        id: uid(12),
                        kind: "file",
                        name: `${key}.txt`,
                        mime: "text/plain",
                        size: new TextEncoder().encode(asText(value)).length,
                        bytes: new TextEncoder().encode(asText(value)),
                        createdAt: Date.now(),
                        source,
                      });
                      toast.success(`Saved ${key}.txt to Files`);
                    }}
                  >
                    <FolderDown />
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await copyText(asText(value));
                      toast.success(t("common.copied"));
                    }}
                  >
                    <Copy />
                    {t("common.copy")}
                  </Button>
                </div>
              </header>
              <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words bg-background p-4 font-mono text-xs leading-6">
                {asText(value)}
              </pre>
            </section>
          );
        }

        return (
          <section
            key={key}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <header className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  {key}
                </span>
                <span className="rounded border border-border bg-background px-1.5 py-px font-mono text-[10px] text-muted-foreground">
                  {binaries.length} file{binaries.length === 1 ? "" : "s"}
                </span>
              </div>
              {binaries.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadBytes(
                      makeZip(
                        binaries.map((file) => ({ name: file.name, bytes: file.bytes }))
                      ),
                      `${key}.zip`,
                      "application/zip"
                    )
                  }
                >
                  <FileArchive />
                  {t("runner.downloadAll")}
                </Button>
              ) : null}
            </header>
            <ul className="divide-y divide-border">
              {binaries.map((file, index) => {
                const previewKey = `${key}-${index}`;
                const showPreview = hiddenPreviews[previewKey] === false;
                return (
                  <FileRow
                    key={previewKey}
                    file={file}
                    source={source}
                    showPreview={showPreview}
                    onTogglePreview={() =>
                      setHiddenPreviews((prev) => ({
                        ...prev,
                        [previewKey]: showPreview,
                      }))
                    }
                  />
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
