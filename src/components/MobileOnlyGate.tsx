import { useEffect, useState, type ReactNode } from 'react';
import { isMobileUserAgent } from '@/lib/mobile-access';

export function MobileOnlyGate({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<'checking' | 'mobile' | 'desktop'>('checking');

  useEffect(() => {
    setAccess(isMobileUserAgent(navigator.userAgent) ? 'mobile' : 'desktop');
  }, []);

  if (access === 'checking') {
    return <div className="min-h-screen bg-background" aria-label="Comprobando dispositivo" />;
  }

  if (access === 'desktop') {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-6 text-center text-foreground">
        <section className="max-w-md">
          <div className="mb-5 text-6xl" aria-hidden="true">📱</div>
          <h1 className="font-heading text-3xl font-bold">Acceso desde celular</h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            ANITRAX STORE está disponible únicamente desde dispositivos móviles. Abre este enlace en tu celular para continuar.
          </p>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
