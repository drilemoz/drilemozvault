import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Meu Cofre | Cofre Digital',
  description: 'Cofre digital pessoal e personalizável para guardar credenciais criptografadas.',
  robots: { index: false, follow: false },
  icons: { icon: '/api/brand/icon' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" data-theme="light"><body>{children}</body></html>;
}
