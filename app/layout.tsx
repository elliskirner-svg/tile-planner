import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tile Layout Planner",
  description: "A fast wall tile layout planner for installers testing origins, datum alignment, masks, and cuts.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
