type ReviewLike = { systemName: string; reviewDate: Date; nextReviewDate: Date | null };

const key = (systemName: string) => systemName.trim().toLocaleLowerCase('fr-FR');

/**
 * Seule la revue la plus récente de chaque système compte : une fois la revue renouvelée
 * (nouvelle ligne pour le même système), l'ancienne ne doit plus déclencher d'alerte.
 */
export function latestReviewPerSystem<T extends ReviewLike>(reviews: T[]): T[] {
  const latest = new Map<string, T>();
  for (const review of reviews) {
    const k = key(review.systemName);
    const current = latest.get(k);
    if (!current || review.reviewDate.getTime() > current.reviewDate.getTime()) latest.set(k, review);
  }
  return [...latest.values()];
}

/** Revues dont l'échéance de renouvellement est dépassée, parmi la dernière de chaque système. */
export function overdueAccessReviews<T extends ReviewLike>(reviews: T[], now = new Date()): T[] {
  return latestReviewPerSystem(reviews).filter((r) => r.nextReviewDate !== null && r.nextReviewDate.getTime() < now.getTime());
}
