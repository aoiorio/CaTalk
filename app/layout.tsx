import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import LangSync from "@/components/LangSync";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-rounded",
  weight: ["400", "500", "700", "800"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CaTalk | Your cat's voice, in human words",
  description:
    "Snap a photo of your cat and a character is born. Play a meow and they talk back in human words, and you can talk to your cat in cat language. (Just for fun!)",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff8ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full antialiased`}>
      <body className="mx-auto flex min-h-full w-full max-w-md flex-col">
        <LangSync />
        {children}
      </body>
    </html>
  );
}
