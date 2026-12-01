import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { PWAInstallPrompt } from '@/components/ui/PWAInstallPrompt';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'ServiçosFácil — Encontre o profissional certo',
    template: '%s | ServiçosFácil',
  },
  description:
    'Plataforma de classificados de prestadores de serviço. Encanador, eletricista, pintor, diarista e muito mais. Encontre o profissional certo na sua região.',
  keywords: ['prestadores de serviço', 'classificados', 'encanador', 'eletricista', 'diarista'],
  authors: [{ name: 'Atriaon' }],
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'ServiçosFácil',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover', // suporta notches iOS
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1a3c5e' },
    { media: '(prefers-color-scheme: dark)', color: '#0a1a28' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="font-sans">
        {children}
        <PWAInstallPrompt />
      </body>
    </html>
  );
}
