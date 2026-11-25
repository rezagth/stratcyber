import { Geist } from 'next/font/google';

const geist = Geist({
  subsets: ['latin'],
  display: 'swap',
});
import './globals.css';
import AuthSessionProvider from '@/components/auth/session-provider';
import { IntegratedLayout } from '@/components/layout/integrated-layout';
import { Toaster } from '@/components/ui/sonner';

export const metadata = {
  title: { default: 'StratCyber — pilotage cybersécurité et conformité des PME, par InfraCyb', template: '%s · StratCyber' },
  description: 'Guides NIS 2, RGPD, DORA, ISO 27001 et outils de pilotage de la cybersécurité des PME, par InfraCyb (RSSI externalisé). Autodiagnostic gratuit en 10 questions.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={geist.className}>
      <body>
        <AuthSessionProvider>
          <IntegratedLayout>
            {children}
          </IntegratedLayout>
          <Toaster position="top-right" richColors closeButton />
        </AuthSessionProvider>
      </body>
    </html>
  );
}
