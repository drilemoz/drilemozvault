import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Drilemoz Vault | Cofre Digital',
  description: 'Protótipo privado de cofre criptografado — não utilize credenciais reais antes de auditoria.',
  robots: { index: false, follow: false },
  icons: { icon: '/icon.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
