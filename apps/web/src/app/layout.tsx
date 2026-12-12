import type { Metadata } from 'next';
import { QueryProvider } from '@/components/providers/query-provider';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import './globals.css';

export const metadata: Metadata = {
  title: 'StagePass — Curated Live Concerts & Box Office',
  description:
    'Discover upcoming live concerts and reserve official passes across VIP ($100), Front Row ($50), and General Admission ($10) in USD.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-[#faf8f5] font-sans text-[#141413] antialiased selection:bg-[#e84825]/15 selection:text-[#b93815]">
        <QueryProvider>
          <SiteHeader />
          <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
            {children}
          </div>
          <SiteFooter />
        </QueryProvider>
      </body>
    </html>
  );
}
