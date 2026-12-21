import type { Instrumentation } from 'next';

export function register() {
  // Rien à initialiser : le suivi des erreurs passe par onRequestError ci-dessous.
}

/** Appelé par Next.js pour toute erreur serveur non rattrapée (routes, pages, actions). */
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { sendErrorAlert } = await import('@/lib/observability/alert');
  const err = error as { message?: string; digest?: string };
  await sendErrorAlert({ message: err?.message ?? 'erreur inconnue', path: request.path, method: request.method, digest: err?.digest });
};
