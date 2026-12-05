import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "維港龍舟競渡 3D · Dragon Boat HK 3D",
  description:
    "跟住鼓點划龍舟，喺夕陽維港衝線。三種模式、三款龍舟、四龍爭標。一鍵節奏划槳 3D 遊戲，Build with Next.js and Three.js.",
  applicationName: "Dragon Boat HK 3D",
  authors: [{ name: "Jacky", url: "https://github.com/jackyson123" }],
  keywords: [
    "dragon boat",
    "龍舟",
    "維港",
    "香港",
    "victoria harbour",
    "rhythm game",
    "Three.js",
    "Next.js",
  ],
  openGraph: {
    title: "維港龍舟競渡 3D · Dragon Boat HK 3D",
    description: "一槳一鼓，划出維港。",
    type: "website",
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#071726",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-HK">
      <body>{children}</body>
    </html>
  );
}
