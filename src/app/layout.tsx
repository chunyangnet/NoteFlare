import type { Metadata } from "next";
import Script from "next/script";
import { resolveExternalAssets } from "@/lib/assets/external-assets";
import { getSiteSettings } from "@/lib/data/repository";
import { getCodeHighlightRuntimeOptions } from "@/plugins/runtime";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();

  return {
    title: {
      default: settings.title,
      template: `%s | ${settings.title}`
    },
    description: settings.description,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000")
  };
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, codeHighlight] = await Promise.all([getSiteSettings(), getCodeHighlightRuntimeOptions()]);
  const externalAssets = resolveExternalAssets(settings);

  return (
    <html lang="en" data-theme={settings.themeMode}>
      <head>
        {externalAssets.stylesheets.map((asset) => (
          <link
            crossOrigin={asset.crossOrigin}
            href={asset.href}
            id={asset.id}
            integrity={asset.integrity}
            key={asset.id}
            media={asset.media}
            rel="stylesheet"
          />
        ))}
      </head>
      <body>
        {children}
        {externalAssets.scripts.map((asset) => (
          <Script
            crossOrigin={asset.crossOrigin}
            id={asset.id}
            integrity={asset.integrity}
            key={asset.id}
            src={asset.src}
            strategy={asset.strategy}
            {...asset.dataAttributes}
          />
        ))}
        {codeHighlight?.copyButton ? (
          <Script id="noteflare-code-copy" strategy="afterInteractive">
            {`document.addEventListener("click",async function(event){var button=event.target instanceof Element?event.target.closest("[data-noteflare-copy-code]"):null;if(!button)return;var frame=button.closest(".nf-code-frame");var code=frame?frame.querySelector("pre code"):null;if(!code)return;try{await navigator.clipboard.writeText(code.textContent||"");button.textContent="Copied";window.setTimeout(function(){button.textContent="Copy"},1400)}catch(_){button.textContent="Copy failed";window.setTimeout(function(){button.textContent="Copy"},1400)}});`}
          </Script>
        ) : null}
      </body>
    </html>
  );
}
