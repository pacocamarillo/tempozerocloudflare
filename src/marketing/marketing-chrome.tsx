import Script from "next/script";
import { PreferencesProvider } from "@/marketing/components/preferences";
import { SiteShell } from "@/marketing/components/site-shell";
import { getMessageOverrides } from "@/marketing/lib/cms";
import { preferenceBootScript } from "@/marketing/lib/i18n";
import { organizationJsonLd } from "@/marketing/lib/seo";
import "@/marketing/marketing.css";

export async function MarketingChrome({ children }: { children: React.ReactNode }) {
  const messageOverrides = await getMessageOverrides();

  return (
    <div className="antialiased marketing-root">
      <Script
        id="lambdascore-prefs"
        strategy="beforeInteractive"
        dangerouslySetInnerHTML={{ __html: preferenceBootScript }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd()),
        }}
      />
      <PreferencesProvider messageOverrides={messageOverrides}>
        <SiteShell>{children}</SiteShell>
      </PreferencesProvider>
    </div>
  );
}
