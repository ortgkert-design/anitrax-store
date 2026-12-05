import { createFileRoute } from '@tanstack/react-router';
import { seo } from '@/lib/commerce';

export const Route = createFileRoute('/mantenimiento')({
  head: () => seo('Mantenimiento', 'ANITRAX STORE está en mantenimiento y volverá pronto.'),
  component: () => null,
});