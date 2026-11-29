import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";

const DESCRIPTION =
  "QR waitlist and digital buzzer for restaurants. Guests join from their phone, wait anywhere and get buzzed when their table is ready. No app. English, Arabic and Urdu.";

export const metadata: Metadata = {
  metadataBase: new URL("https://tableandbell.com"),
  title: { default: "Table & Bell | Restaurant waitlist and digital buzzer", template: "%s | Table & Bell" },
  description: DESCRIPTION,
  applicationName: "Table & Bell",
  // Set here (not as app/icon.png etc.) so a restaurant's own pages can replace them:
  // customers' guest pages and dashboards show the restaurant's logo, not ours.
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/brand/icon.png", type: "image/png" }],
    apple: "/brand/apple-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "Table & Bell",
    url: "https://tableandbell.com",
    title: "Table & Bell | Restaurant waitlist and digital buzzer",
    description: DESCRIPTION,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Table & Bell: QR waitlist and digital buzzer for restaurants" }],
  },
  twitter: { card: "summary_large_image", title: "Table & Bell", description: DESCRIPTION, images: ["/og-image.png"] },
};

export const viewport: Viewport = {
  themeColor: "#1c1917",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen antialiased">
        {/* Keyboard users can jump past the header straight to the page (QA report A11Y-01). */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-ink focus:text-white focus:text-sm focus:font-bold"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
