import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'DCLive – We Care... We Share... & We Are on Air!',
  description: 'DCLive Multi-Platform Live Radio & Video Broadcasting (dclive.in)',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#060A18] text-white antialiased">
        <header className="border-b border-white/10 bg-[#0B0F1E]/95 backdrop-blur px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center font-black">
              DC
            </div>
            <div>
              <div className="font-extrabold tracking-tight leading-none">DCLive</div>
              <div className="text-[11px] text-sky-400">We Care... We Share... &amp; We Are on Air!</div>
            </div>
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium text-slate-300">
            <Link href="/" className="hover:text-white">Listen Live</Link>
            <Link href="/studio" className="hover:text-white">Broadcaster Studio</Link>
            <Link href="/admin" className="hover:text-white">Admin Dashboard</Link>
          </nav>
        </header>
        <main className="max-w-7xl mx-auto p-6">{children}</main>
      </body>
    </html>
  );
}
