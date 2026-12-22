import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "./globals.css";
import { hasDatabase } from "@/db/client";
import { organizationFromRequestHost } from "@/lib/tenant";
import { getSiteSettings, themeStyleVars } from "@/modules/site/settings";

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap";

export async function generateMetadata(): Promise<Metadata> {
  const organization = await organizationFromRequestHost();
  return { title: organization?.name ?? "Acceso" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let theme: Record<string, string> | undefined;
  try {
    if (hasDatabase()) {
      const organization = await organizationFromRequestHost();
      if (organization) {
        const settings = await getSiteSettings(organization.id);
        theme = themeStyleVars(settings);
      }
    }
  } catch {
    theme = undefined;
  }

  return (
    <html lang="es-MX">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body style={theme as CSSProperties | undefined}>{children}</body>
    </html>
  );
}
