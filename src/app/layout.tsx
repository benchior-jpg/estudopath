import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Nunito } from "next/font/google";
import { BgmController } from "@/components/audio/bgm-controller";
import { Navbar } from "@/components/layout/navbar";
import { ThemeProvider } from "@/components/theme-provider";
import { getSettings, getStats } from "@/lib/db/queries";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EstudoPath",
  description: "Transforme qualquer tema ou PDF em uma trilha gamificada de lições.",
  applicationName: "EstudoPath",
  appleWebApp: { capable: true, title: "EstudoPath", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const [stats, settings] = await Promise.all([getStats(), getSettings()]);

  return (
    // suppressHydrationWarning: o next-themes ajusta a classe do <html> antes da hidratação.
    <html
      lang="pt-BR"
      className={`${nunito.variable} h-full antialiased`}
      data-accent={settings.accentColor}
      data-font-scale={settings.fontScale}
      data-reduced-motion={settings.reducedMotion ? "true" : "false"}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col bg-background text-ink-2">
        <ThemeProvider>
          <BgmController />
          <Navbar stats={stats} settings={settings} />
          <div className="flex flex-1 flex-col pb-20 lg:pb-0">{children}</div>
        </ThemeProvider>
      </body>
    </html>
  );
}
