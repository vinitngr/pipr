"use client";

import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PreferencesProvider } from "@/lib/hooks/usePreferences";
import { SecretProvider } from "@/lib/hooks/useSecrets";
import { I18nProvider } from "@/lib/i18n";
import { Toaster } from "@/components/ui/sonner";
import { SavedProvider } from "./SavedProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <PreferencesProvider>
        <SecretProvider>
          <I18nProvider>
            <TooltipProvider delay={200}>
              <SavedProvider>
                {children}
                <Toaster />
              </SavedProvider>
            </TooltipProvider>
          </I18nProvider>
        </SecretProvider>
      </PreferencesProvider>
    </ThemeProvider>
  );
}
