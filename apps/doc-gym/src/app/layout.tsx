import type { Metadata } from 'next';
import '@/styles/globals.css';
import '@/styles/editor.css';

export const metadata: Metadata = {
  title: 'Inscriptions',
  description: 'Doc-first inline clarity tool'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
