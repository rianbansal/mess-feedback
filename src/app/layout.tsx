import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mess Feedback",
  description: "Rate today's mess food in 10 seconds. Anonymous.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

// No web fonts on purpose: the phone's built-in font loads instantly on slow Wi-Fi.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-white text-stone-900">{children}</body>
    </html>
  );
}
