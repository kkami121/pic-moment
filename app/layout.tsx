import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Archivo, Hahmlet, Nanum_Pen_Script, Special_Elite } from "next/font/google";
import { cookies, headers } from "next/headers";
import { LocaleProvider } from "@/lib/localeContext";
import { getTranslations } from "@/lib/translations/index";
import "./globals.css";

// 화면 글씨는 타자기체 Special Elite로 통일합니다. 한글이 없는 글꼴이라 한글은 획이 비슷한 함렛이 맡습니다.
const body = Hahmlet({ weight: ["400", "500", "700"], preload: false, adjustFontFallback: false, variable: "--font-body" });
const bold = Archivo({ weight: "700", preload: false, variable: "--font-bold" });
const type = Special_Elite({ weight: "400", preload: false, adjustFontFallback: false, variable: "--font-type" });
const hand = Nanum_Pen_Script({ weight: "400", preload: false, variable: "--font-hand" });

export async function generateMetadata(): Promise<Metadata> {
  const t = getTranslations((await cookies()).get("NEXT_LOCALE")?.value ?? "ko");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const description = t.heroDesc.replaceAll("\n", " ");
  return {
    metadataBase: URL.canParse(`${proto}://${host}`) ? new URL(`${proto}://${host}`) : null,
    title: "pic moment",
    description,
    openGraph: { title: "pic moment", description, images: ["/samples/noir.jpg"] },
    formatDetection: { telephone: false, email: false, address: false }
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#5a5653"
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value ?? "ko";
  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${body.variable} ${bold.variable} ${type.variable} ${hand.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <LocaleProvider locale={locale}>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
