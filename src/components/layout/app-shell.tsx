"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { InstallInvite } from "@/features/install/install-invite";
import { TransactionSheetProvider } from "@/features/transactions/transaction-sheet";
import { AppDataProvider } from "@/hooks/use-app-data";
import { ServiceWorkerManager } from "@/pwa/service-worker-manager";
import { BottomNav } from "./bottom-nav";
import { OfflineBadge } from "./offline-badge";
import { Sidebar } from "./sidebar";
import { SplashControl } from "./splash-control";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AppDataProvider>
        <SplashControl />
        <TransactionSheetProvider>
          <a
            href="#contenu"
            className="sr-only z-50 rounded-lg bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            Aller au contenu
          </a>
          <Sidebar />
          <div className="lg:pl-64">
            <OfflineBadge />
            <main id="contenu" tabIndex={-1} className="pb-nav min-h-dvh outline-none lg:pb-16">
              {children}
            </main>
          </div>
          <BottomNav />
          <InstallInvite />
          <Toaster />
        </TransactionSheetProvider>
      </AppDataProvider>
      <ServiceWorkerManager />
    </MotionConfig>
  );
}
