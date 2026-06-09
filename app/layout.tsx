import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AURA SOS Supplier Scout",
  description:
    "Find and rank local private security companies as potential AURA SOS supplier partners.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
