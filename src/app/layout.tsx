import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BioFitness",
  description: "CRM και προγράμματα προπόνησης BioFitness",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
