import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SWELECT CRM | SWELECT Energy Systems Limited",
  description:
    "Enterprise Solar EPC, IPP & Direct Sales Lifecycle CRM for SWELECT Energy Systems Limited.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f4f6f9] font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
