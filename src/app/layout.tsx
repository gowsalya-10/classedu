import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navigation } from "@/components/Navigation";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { getCurrentMembership } from "@/lib/membership";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ClassEdu",
  description: "Class coordination web app",
  manifest: "/manifest.json",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const membership = await getCurrentMembership();
  const role = membership?.role || null;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegistration />
        <div className="flex flex-1">
          <Navigation role={role} />
          <main className="flex-1 md:ml-0 pb-16 md:pb-0">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
