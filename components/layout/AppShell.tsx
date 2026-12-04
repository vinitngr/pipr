"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Compass,
  Files,
  Languages,
  LayoutGrid,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Search,
  Settings,
  Sparkles,
  SquarePen,
  Star,
  Sun,
  Workflow,
  ChevronDown,
  ChevronRight,
  Plus,
} from "lucide-react";
import { LinkButton } from "@/components/ui/link-button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/lib/icons";
import { listManifests } from "@/lib/tools/registry";
import type { ToolManifest } from "@/lib/tools/types";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { usePreferences } from "@/lib/hooks/usePreferences";
import { LOCALES } from "@/lib/i18n/locales";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PiprLogo } from "@/components/layout/PiprLogo";
import { AuthButton } from "@/components/community/AuthButton";
import { useCommunityEnabled } from "@/lib/hooks/useCommunity";
import { CommandPalette } from "@/components/search/CommandPalette";

const PRIMARY_NAV = [
  { href: "/", key: "nav.home", label: "Home", icon: Sparkles },
  { href: "/tools", key: "nav.tools", label: "Tools", icon: LayoutGrid },
  { href: "/workflows", key: "nav.workflows", label: "Workflows", icon: Workflow },
  { href: "/files", key: "nav.files", label: "Files", icon: Files },
  { href: "/history", key: "nav.history", label: "History", icon: Clock },
  { href: "/community", key: "nav.community", label: "Community", icon: Compass },
  { href: "/saved", key: "nav.saved", label: "Starred", icon: Star },
] as const;

const VISIBLE_CATEGORIES = ["pdf", "generators", "security", "text", "files"] as const;

const GROUP_LABEL: Record<string, string> = {
  pdf: "PDF tools",
  generators: "Generators",
  security: "Security & data",
  text: "Text & data",
  files: "Files & lists",
  workflows: "Workflows",
};

/** Whisper-quiet per-group tints — just a color, nothing else. */
const GROUP_TINT: Record<string, string> = {
  pdf: "bg-[#f43f5e]/[0.05]",
  generators: "bg-[#f59e0b]/[0.05]",
  security: "bg-[#6366f1]/[0.05]",
  text: "bg-[#0ea5e9]/[0.05]",
  files: "bg-[#14b8a6]/[0.05]",
  workflows: "bg-[#8b5cf6]/[0.05]",
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const fullscreen =
    (pathname.startsWith("/workflows/") && pathname.endsWith("/edit")) ||
    pathname.startsWith("/editor");

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      {!fullscreen && <Sidebar pathname={pathname} />}
      <main
        className={cn(
          "relative flex min-w-0 flex-1 flex-col",
          fullscreen ? "overflow-hidden" : "overflow-y-auto"
        )}
      >
        {children}
      </main>
    </div>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const { isSaved } = useSavedContext();
  const [open, setOpen] = useState<Record<string, boolean>>({
    pdf: true,
    generators: false,
    security: false,
    text: false,
    files: false,
    workflows: true,
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const manifests = useMemo(() => listManifests(), []);

  const grouped = useMemo(() => {
    const map = new Map<string, ToolManifest[]>();
    for (const category of VISIBLE_CATEGORIES) map.set(category, []);
    map.set("workflows", []);
    for (const manifest of manifests) {
      if (manifest.hidden) continue;
      const key =
        manifest.kind === "workflow" ? "workflows" : manifest.category;
      const list = map.get(key);
      if (list) list.push(manifest);
    }
    // User-saved workflows float to the top of the list.
    const workflows = map.get("workflows");
    if (workflows) {
      workflows.sort((a, b) => {
        const aUser = !a.id.startsWith("wf:bw-");
        const bUser = !b.id.startsWith("wf:bw-");
        if (aUser !== bUser) return aUser ? -1 : 1;
        return 0;
      });
    }
    return [...map.entries()];
  }, [manifests]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const sidebarContent = (
    <SidebarContent
      pathname={pathname}
      onSearch={() => setSearchOpen(true)}
      open={open}
      setOpen={setOpen}
      grouped={grouped}
      isSaved={isSaved}
    />
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      <div className="flex md:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger className="absolute left-3 top-3 z-30" aria-label="Menu">
            <PanelLeft className="size-4" />
          </SheetTrigger>
          <SheetContent side="left" className="w-[260px] p-0">
            <div className="flex h-full flex-col bg-sidebar">
              {sidebarContent}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}

function SidebarContent({
  pathname,
  onSearch,
  open,
  setOpen,
  grouped,
  isSaved,
}: {
  pathname: string;
  onSearch: () => void;
  open: Record<string, boolean>;
  setOpen: (update: (prev: Record<string, boolean>) => Record<string, boolean>) => void;
  grouped: [string, ToolManifest[]][];
  isSaved: (kind: "tool" | "workflow", refId: string) => boolean;
}) {
  const { t, tToolName, tCategory } = useI18n();
  const communityEnabled = useCommunityEnabled();
  const { preferences, update } = usePreferences();
  const { setTheme, theme, resolvedTheme } = useTheme();
  const { items: savedItems } = useSavedContext();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const savedCount = savedItems.length;

  const toggleOpen = (key: string) =>
    setOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  const [more, setMore] = useState<Record<string, boolean>>({});
  const toggleMore = (key: string) =>
    setMore((prev) => ({ ...prev, [key]: !prev[key] }));

  const ThemeIcon =
    !mounted || theme === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;
  const themeLabel =
    !mounted || theme === "system"
      ? t("settings.system")
      : resolvedTheme === "dark"
        ? t("settings.dark")
        : t("settings.light");

  return (
    <>
      {/* Brand */}
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border px-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          aria-label="Pipr home"
        >
          <PiprLogo className="size-8" />
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            pipr
          </span>
        </Link>
        <span className="ml-auto inline-flex items-center rounded-full border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          local
        </span>
      </div>

      {/* Quick actions — the workflow button owns the row; appearance,
          language and settings collapse into the 3-dot menu. */}
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border px-3 py-2.5">
        <LinkButton
          href="/workflows/new/edit"
          variant="run"
          size="sm"
          className="min-w-0 flex-1"
          aria-label={t("home.newWorkflow")}
        >
          <Plus className="size-3.5" />
          <span className="truncate">{t("home.newWorkflow")}</span>
        </LinkButton>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="More options"
            title="More options"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-input bg-background text-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuItem
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <ThemeIcon className="size-3.5" />
              {t("settings.appearance")}
              <span className="ml-auto text-xs text-muted-foreground">
                {themeLabel}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Languages className="size-3.5" />
                {t("settings.language")}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="min-w-36">
                {LOCALES.map((locale) => (
                  <DropdownMenuItem
                    key={locale.id}
                    onClick={() => update({ locale: locale.id })}
                    className="justify-between gap-2"
                  >
                    {locale.label}
                    {preferences.locale === locale.id ? (
                      <Check className="size-3.5" />
                    ) : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => (window.location.href = "/settings")}
            >
              <Settings className="size-3.5" />
              {t("settings.title")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {communityEnabled ? <AuthButton /> : null}
      </div>

      {/* Search */}
      <div className="shrink-0 px-3 py-2.5">
        <button
          type="button"
          onClick={onSearch}
          className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-background px-3 text-left text-sm text-muted-foreground shadow-xs transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <Search className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">
            {t("tools.searchPlaceholder")}
          </span>
          <kbd className="hidden shrink-0 rounded border border-border bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground sm:inline-block">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Nav */}
      <nav
        className="scrollbar-thin flex-1 overflow-y-auto px-2 pb-3"
        aria-label="Navigation"
      >
        <ul className="space-y-0.5 pb-2">
          {PRIMARY_NAV.filter(
            (item) => communityEnabled || item.href !== "/community"
          ).map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  data-active={active}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors accent-reveal",
                    active
                      ? "bg-accent text-accent-foreground shadow-[inset_0_0_0_1px_var(--border)]"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  )}
                >
                  <item.icon
                    className={cn(
                      "size-[17px] shrink-0 transition-colors",
                      active
                        ? "text-[#FF6B6B]"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <span className="flex-1">{t(item.key) || item.label}</span>
                  {item.href === "/saved" && mounted && savedCount > 0 ? (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] leading-none text-foreground">
                      {savedCount}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        {grouped.map(([categoryId, items]) => {
          const expanded = !!more[categoryId];
          const visible = expanded ? items : items.slice(0, 4);
          return (
          <Group
            key={categoryId}
            label={tCategory(categoryId, GROUP_LABEL[categoryId] ?? categoryId)}
            count={items.length}
            open={!!open[categoryId]}
            onToggle={() => toggleOpen(categoryId)}
            tint={GROUP_TINT[categoryId] ?? "bg-foreground/[0.03]"}
          >
            <ul className="space-y-0.5">
              {categoryId === "pdf" ? (
                <li key="pdf-editor">
                  <Link
                    href="/pdf-editor"
                    aria-current={isActive(pathname, "/pdf-editor") ? "page" : undefined}
                    data-active={isActive(pathname, "/pdf-editor")}
                    className={cn(
                      "group relative flex items-center gap-2 rounded-md px-2 py-[7px] text-[13px] transition-colors accent-reveal",
                      isActive(pathname, "/pdf-editor")
                        ? "bg-primary/10 font-medium text-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-[5px] border border-border/50 bg-background text-muted-foreground transition-colors",
                        isActive(pathname, "/pdf-editor")
                          ? "border-[#FF6B6B]/30 bg-[#FF6B6B]/10 text-[#FF6B6B]"
                          : "group-hover:border-foreground/25 group-hover:text-foreground"
                      )}
                    >
                      <SquarePen className="size-3" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {t("tools.editorName")}
                    </span>
                  </Link>
                </li>
              ) : null}
              {visible.map((manifest) => {
                const href =
                  manifest.kind === "workflow"
                    ? `/workflows/${manifest.id.replace(/^wf:/, "")}`
                    : `/tools/${encodeURIComponent(manifest.id)}`;
                const active = isActive(pathname, href);
                return (
                  <li key={manifest.id}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      data-active={active}
                      className={cn(
                        "group relative flex items-center gap-2 rounded-md px-2 py-[7px] text-[13px] transition-colors accent-reveal",
                        active
                          ? "bg-primary/10 font-medium text-foreground"
                          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-[5px] border border-border/50 bg-background text-muted-foreground transition-colors",
                          active
                            ? "border-[#FF6B6B]/30 bg-[#FF6B6B]/10 text-[#FF6B6B]"
                            : "group-hover:border-foreground/25 group-hover:text-foreground"
                        )}
                      >
                        <Icon name={manifest.icon} className="size-3" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {tToolName(manifest.id, manifest.name)}
                      </span>
                      {isSaved(
                        manifest.kind === "workflow" ? "workflow" : "tool",
                        manifest.id
                      ) ? (
                        <Star className="size-3 shrink-0 fill-current text-warning" />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {items.length > 4 ? (
              <button
                type="button"
                onClick={() => toggleMore(categoryId)}
                className="mt-1 flex w-full items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
              >
                {expanded ? (
                  <>{t("common.showLess")} <ChevronDown className="size-3" /></>
                ) : (
                  <>{t("common.showMore")} ({items.length - 4}) <ChevronRight className="size-3" /></>
                )}
              </button>
            ) : null}
          </Group>
          );
        })}
      </nav>
    </>
  );
}

function Group({
  label,
  open,
  onToggle,
  count,
  tint,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  count?: number;
  tint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mt-2 rounded-md", tint)}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 rounded-md px-2.5 py-1.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground"
      >
        {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
        <span className="flex-1">{label}</span>
        {typeof count === "number" && count > 0 ? (
          <span className="rounded bg-muted px-1 font-mono text-[9px] font-normal">
            {count}
          </span>
        ) : null}
      </button>
      {open ? <div className="pt-0.5">{children}</div> : null}
    </div>
  );
}
