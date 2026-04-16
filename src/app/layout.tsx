import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/components/LanguageProvider';
import { Sidebar } from '@/components/Sidebar';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'INALLM - Boss Orchestrator',
  description: 'Bridge application for Boss & AntiGravity',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className="dark" suppressHydrationWarning>
      <body className={`${inter.className} bg-black text-gray-100 min-h-screen flex`}>
        <LanguageProvider>
          {/* Sidebar */}
          <Sidebar />

          {/* Main Content */}
          <main className="flex-1 overflow-auto h-screen relative bg-gray-950/50">
            {children}
          </main>
        </LanguageProvider>
        <div style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          fontStyle: 'italic',
          textTransform: 'uppercase',
          zIndex: 9999,
          opacity: 0.4,
          pointerEvents: 'none',
          fontSize: '0.8rem',
          color: '#b0b0b0'
        }}>
          BURAK CAN İNAL
        </div>
      </body>
    </html>
  );
}
