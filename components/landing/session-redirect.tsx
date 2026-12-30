'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

/** Une personne déjà connectée va droit dans son espace. */
export function SessionRedirect() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const role = session?.user?.role;
  useEffect(() => {
    if (status === 'authenticated') router.replace(role === 'client' ? '/client' : role === 'partner' ? '/partner' : '/dashboard');
  }, [status, role, router]);
  return null;
}
