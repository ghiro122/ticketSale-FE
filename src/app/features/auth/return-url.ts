/**
 * Accetta solo percorsi interni all'applicazione come destinazione dopo il login,
 * per evitare redirect verso siti esterni (open redirect).
 */
export function safeReturnUrl(returnUrl: string | undefined, fallback: string): string {
  if (!returnUrl || !returnUrl.startsWith('/') || returnUrl.startsWith('//')) return fallback;
  if (returnUrl.startsWith('/login') || returnUrl.startsWith('/register')) return fallback;
  return returnUrl;
}
