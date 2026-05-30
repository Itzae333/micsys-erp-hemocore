import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'HemoCore', template: '%s — HemoCore' },
  description: 'ERP especializado para clínicas de hemodiálisis en México',
  icons: { icon: '/brand/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body>{children}</body>
    </html>
  );
}
