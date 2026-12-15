import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";
import { Navigation } from "@/components/Navigation";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { getCurrentMembership } from "@/lib/membership";

const geistSans = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  style: "normal",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  style: "normal",
});

export const metadata: Metadata = {
  title: "ClassEdu",
  description: "Class coordination web app",
  manifest: "/manifest.json",
};

async function NavigationWithRole() {
  const membership = await getCurrentMembership();
  return <Navigation role={membership?.role || null} />;
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegistration />
        <div className="flex flex-1">
          <Suspense fallback={<Navigation role={null} />}>
            <NavigationWithRole />
          </Suspense>
          <main className="flex-1 md:ml-0 pb-16 md:pb-0">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
