import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "COVAX | Universal Vaccination Portal",
  description: "Secure, fast, and easy-to-use vaccination management portal. Manage doses, track due dates, and generate digital identity QR codes.",
  keywords: "vaccination, covax, health portal, immunization, clinic management, digital health",
  openGraph: {
    title: "COVAX Portal - Secure Vaccination Management",
    description: "Secure, fast, and easy-to-use vaccination management portal. Log doses and check schedules easily.",
    siteName: "COVAX",
    type: "website",
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/logo.png" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <a 
          href="mailto:shriramcodeorg@gmail.com?subject=Bug%20Report%3A%20COVAX%20Portal" 
          title="Report a Bug"
          className="fixed bottom-6 right-6 bg-red-600 text-white p-4 rounded-full shadow-2xl hover:bg-red-700 transition-all font-bold flex items-center gap-2 z-[9999] group border border-red-500 overflow-hidden"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/></svg>
          <span className="hidden group-hover:inline-block pr-2 whitespace-nowrap">Report Bug</span>
        </a>
      </body>
    </html>
  );
}
