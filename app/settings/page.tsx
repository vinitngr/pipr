"use client";

import { useTheme } from "next-themes";
import { Database, Languages, Monitor, Moon, Palette, Settings, ShieldCheck, Sun, Trash2 } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/lib/hooks/usePreferences";
import { useI18n } from "@/lib/i18n";
import { LOCALES } from "@/lib/i18n/locales";
import { ACCENTS } from "@/lib/theme/accents";
import { useFiles } from "@/lib/hooks/useFiles";
import { useRuns } from "@/lib/hooks/useRuns";
import { useSavedContext } from "@/components/providers/SavedProvider";
import { useCommunityEnabled } from "@/lib/hooks/useCommunity";
import { SecretsSettings } from "@/components/settings/SecretsSettings";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { config } from "@/lib/config";
import type { Locale, ThemeMode } from "@/lib/types";

const THEMES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export default function SettingsPage() {
  const { t } = useI18n();
  const { preferences, update, reset } = usePreferences();
  const { theme, setTheme } = useTheme();
  const { clear: clearFiles } = useFiles();
  const { clear: clearRuns } = useRuns();
  const { clear: clearSaved } = useSavedContext();
  const communityEnabled = useCommunityEnabled();

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("nav.settings")}
        title={t("settings.title")}
        description={t("settings.subtitle")}
      />

      <section className="mb-6 rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">{t("settings.appearance")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label className="mb-2 block">{t("settings.theme")}</Label>
            <div className="flex flex-wrap gap-1.5">
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  aria-pressed={theme === item.id}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors",
                    theme === item.id
                      ? "border-foreground/20 bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  )}
                >
                  <item.icon className="size-3.5" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label className="mb-2 block">{t("settings.accent")}</Label>
            <div className="flex flex-wrap gap-1.5">
              {ACCENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ accent: item.id })}
                  aria-pressed={preferences.accent === item.id}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors",
                    preferences.accent === item.id
                      ? "border-foreground/20 bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  )}
                >
                  <span
                    className="size-3 rounded-full border border-border"
                    style={{ background: `var(--accent-swatch)` }}
                    data-accent-preview={item.id}
                  />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mb-6 rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">History &amp; privacy</h2>
        <div className="space-y-3">
          <SettingRow
            label="Keep run history"
            description="Record every tool and workflow run in History. Turn off and nothing is stored."
            checked={preferences.keepHistory}
            onChange={(value) => update({ keepHistory: value })}
          />
        </div>
      </section>

      <section className="mb-6 rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">{t("settings.workflow")}</h2>
        <div className="space-y-3">
          <SettingRow
            label={t("settings.autosaveOutputs")}
            description={t("settings.autosaveOutputsDesc")}
            checked={preferences.autosaveOutputs}
            onChange={(value) => update({ autosaveOutputs: value })}
          />
          <SettingRow
            label={t("settings.autoSaveDrafts")}
            description={t("settings.autoSaveDraftsDesc")}
            checked={preferences.autoSaveDrafts}
            onChange={(value) => update({ autoSaveDrafts: value })}
          />
        </div>
      </section>

      <section className="mb-6 rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">{t("settings.language")}</h2>
        <div className="flex flex-wrap gap-1.5">
          {LOCALES.map((locale) => (
            <button
              key={locale.id}
              type="button"
              onClick={() => update({ locale: locale.id as Locale })}
              aria-pressed={preferences.locale === locale.id}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors",
                preferences.locale === locale.id
                  ? "border-foreground/20 bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              )}
            >
              <Languages className="size-3.5" />
              {locale.label}
            </button>
          ))}
        </div>
      </section>

      <SecretsSettings />

      <section className="mb-6 rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">{t("settings.storage")}</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          {t("settings.storageDesc")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void clearFiles()}>
            <Trash2 />
            {t("settings.clearFiles")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void clearRuns()}>
            <Trash2 />
            {t("settings.clearHistory")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void clearSaved()}>
            <Trash2 />
            {t("settings.clearSaved")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            {t("settings.reset")}
          </Button>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">{t("settings.capabilities")}</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          Drivers selected by environment variables.
        </p>
        <dl className="grid gap-2 text-xs sm:grid-cols-3">
          <Driver label="Storage" value={config.storage} />
          <Driver label="Execution" value={config.execution} />
          <Driver
            label="Community"
            value={communityEnabled ? config.community : "off (COMMUNITY=off)"}
          />
        </dl>
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          100% local-first. Nothing leaves your device.
        </p>
      </section>
    </PageContainer>
  );
}

function SettingRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border/60 bg-background p-3">
      <div>
        <Label className="text-sm">{label}</Label>
        {description ? (
          <p className="text-[11px] text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} size="sm" />
    </div>
  );
}

function Driver({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border/60 bg-background px-2 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono text-[11px]">{value}</span>
    </div>
  );
}

void Settings;
void Palette;
void Database;
