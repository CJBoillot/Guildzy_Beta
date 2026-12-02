import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Headings. Shipped with the app, so there is no request to a font service.
const fira = localFont({
  variable: "--font-fira",
  display: "swap",
  src: [
    { path: "./fonts/fira-sans-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/fira-sans-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/fira-sans-latin-700-normal.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  title: "Guildzy",
  description:
    "Find the right guild and the right people to play with in World of Warcraft: Forever.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fira.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
