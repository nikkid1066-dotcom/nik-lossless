import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "nikAA — nik listen",
  description: "Liquid Glass & Monochrome HiFi Web Music Player with Mood Color Studio"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
