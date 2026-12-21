'use client';

import { useEffect, useState } from 'react';

type Branding = { name: string; logoUrl: string | null; primaryColor: string | null };

/** Bandeau « accompagné par » aux couleurs du partenaire ; rien pour un client direct. */
export function PartnerBrand() {
  const [brand, setBrand] = useState<Branding | null>(null);
  useEffect(() => {
    fetch('/api/client/branding').then((r) => (r.ok ? r.json() : null)).then(setBrand).catch(() => setBrand(null));
  }, []);
  if (!brand) return null;
  return (
    <div className="flex items-center gap-3 rounded-md border px-4 py-2 text-sm" style={brand.primaryColor ? { borderColor: brand.primaryColor } : undefined}>
      {brand.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- logo externe du partenaire, adresse https validée
        <img src={brand.logoUrl} alt="" className="h-6 w-auto" referrerPolicy="no-referrer" />
      )}
      <span>Accompagné par <strong style={brand.primaryColor ? { color: brand.primaryColor } : undefined}>{brand.name}</strong></span>
    </div>
  );
}
