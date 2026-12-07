import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '../components/ThemeProvider';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'cyrillic-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TopoLens — Редактор и анализ топологии сетей',
  description:
    'Веб-приложение для проектирования, визуализации и структурного анализа компьютерных сетей с ролевым доступом и PostgreSQL.',
  openGraph: {
    title: 'TopoLens — Редактор и анализ топологии сетей',
    description:
      'Веб-приложение для проектирования, визуализации и структурного анализа компьютерных сетей.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TopoLens — Редактор и анализ топологии сетей',
    description:
      'Визуальный редактор топологий и структурный анализ компьютерных сетей.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ru"
      className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-blue-600/20 selection:text-blue-900 dark:bg-slate-950 dark:text-slate-100 dark:selection:bg-blue-500/30 dark:selection:text-blue-100"
        suppressHydrationWarning
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
