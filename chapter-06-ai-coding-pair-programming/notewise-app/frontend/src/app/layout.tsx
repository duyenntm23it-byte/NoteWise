import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ThemeSwitch } from "@/components/theme-switch";
import { AuthProvider } from "@/components/auth-provider";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource-variable/inter";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "NoteWise",
    template: "%s | NoteWise",
  },
  description: "Quản lý tài liệu, luyện tập với quiz và theo dõi tiến độ ôn thi.",
  openGraph: {
    siteName: "NoteWise",
    type: "website",
    locale: "vi_VN",
    title: "NoteWise",
    description: "Quản lý tài liệu, luyện tập với quiz và theo dõi tiến độ ôn thi.",
  },
  twitter: {
    card: "summary_large_image",
    title: "NoteWise",
    description: "Quản lý tài liệu, luyện tập với quiz và theo dõi tiến độ ôn thi.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <ThemeSwitch />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
