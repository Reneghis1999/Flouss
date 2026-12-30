import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { Splash } from "@/components/layout/splash";
import { APP_DESCRIPTION, APP_NAME, APP_SLOGAN } from "@/lib/app";
import { THEME_SCRIPT } from "@/lib/theme";
import { SPLASH_SCRIPT } from "@/lib/splash";
import { INSTALL_SCRIPT } from "@/pwa/install-script";
import { startupImages } from "@/pwa/splash-screens";
import "./globals.css";

/** Titres et montants : ses rondeurs prolongent le « F » du logo. Livrée avec l'application, donc disponible hors connexion. */
const gabarito = localFont({ src: "./fonts/gabarito.woff2", weight: "400 900", variable: "--font-gabarito", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${APP_NAME} — ${APP_SLOGAN}`, template: `%s · ${APP_NAME}` },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default", startupImage: startupImages },
  formatDetection: { telephone: false, date: false, address: false, email: false },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  // Chrome Android réduit la page quand le clavier s'ouvre : le bouton d'enregistrement reste visible.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${GeistSans.variable} ${gabarito.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_SCRIPT};${SPLASH_SCRIPT};${INSTALL_SCRIPT}` }} />
      </head>
      <body>
        <Splash />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
