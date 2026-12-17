import type { Metadata, Viewport } from "next";
import { Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";

const maru = Zen_Maru_Gothic({
  variable: "--font-maru",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CaTalk | 猫の声が、ひとの言葉になる",
  description:
    "うちの子の写真からキャラクターが誕生。鳴き声を聞かせると、その子が人間の言葉でおしゃべりします。(エンタメアプリです)",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff8ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${maru.variable} h-full antialiased`}>
      <body className="mx-auto flex min-h-full w-full max-w-md flex-col">
        {children}
      </body>
    </html>
  );
}
