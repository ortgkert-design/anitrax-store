import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

export function DraftNotice() {
  return <div className="mb-6 rounded-lg border border-primary/40 bg-primary/5 p-4 text-sm"><strong>BORRADOR — PENDIENTE DE REVISIÓN LEGAL</strong><p className="mt-1 text-muted-foreground">Este documento se publica únicamente como borrador informativo. No sustituye asesoría legal ni constituye una renuncia a derechos aplicables.</p></div>;
}

export function LegalDocument({ title, updated = '06 de diciembre de 2026', children }: { title: string; updated?: string; children: ReactNode }) {
  return <main className="store-page mx-auto max-w-3xl pb-28"><div className="mb-8 border-b border-border pb-6"><p className="text-xs font-bold tracking-[0.2em] text-primary">ANITRAX STORE</p><h1 className="page-title mt-2">{title}</h1><p className="mt-2 text-sm text-muted-foreground">Borrador actualizado: {updated}</p></div><DraftNotice/><article className="space-y-6 text-sm leading-7 text-foreground">{children}</article><nav aria-label="Documentos legales" className="mt-10 flex flex-wrap gap-3 border-t border-border pt-6 text-sm"><Link className="text-primary underline" to="/privacidad">Privacidad</Link><Link className="text-primary underline" to="/terminos">Términos de uso</Link><Link className="text-primary underline" to="/reembolsos">Reembolsos</Link><Link className="text-primary underline" to="/politica-pay">ANITRAX PAY</Link><Link className="text-primary underline" to="/soporte">Soporte</Link></nav></main>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="mb-2 font-heading text-xl font-bold">{title}</h2>{children}</section>;
}
