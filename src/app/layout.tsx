import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BioFitness",
  description: "CRM και προγράμματα προπόνησης BioFitness",
  appleWebApp: { capable: true, title: "BioFitness", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#059669",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
