import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PRATECH Agent Hub",
    template: "%s · PRATECH Agent Hub",
  },
  description: "Private control room for PRATECH agents: lead finding, marketing, client management and site building.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        className="min-h-screen bg-ink font-sans text-white antialiased"
        style={
          {
            "--font-sans": '"Inter Variable", Inter, system-ui, sans-serif',
            "--font-display": '"Space Grotesk Variable", "Space Grotesk", sans-serif',
          } as CSSProperties
        }
      >
        {children}
      </body>
    </html>
  );
}
