const MOBILE_USER_AGENT = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i;

export function isMobileUserAgent(userAgent: string | null | undefined): boolean {
  return Boolean(userAgent && MOBILE_USER_AGENT.test(userAgent));
}

export function isDesktopHtmlRequest(request: Request): boolean {
  const acceptsHtml = request.headers.get('accept')?.includes('text/html') ?? false;
  const userAgent = request.headers.get('user-agent');
  return acceptsHtml && Boolean(userAgent) && !isMobileUserAgent(userAgent);
}

export function mobileOnlyResponse(): Response {
  return new Response(`<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ANITRAX STORE · Acceso móvil</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#09090b;color:#fafafa;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box">
<main style="max-width:420px"><div style="font-size:52px;margin-bottom:18px">📱</div><h1 style="margin:0 0 12px;font-size:28px">Acceso desde celular</h1><p style="margin:0;color:#a1a1aa;line-height:1.6">ANITRAX STORE está disponible únicamente desde dispositivos móviles. Abre este enlace en tu celular para continuar.</p></main>
</body></html>`, { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
