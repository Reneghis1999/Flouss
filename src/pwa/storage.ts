/**
 * Demande au navigateur de ne pas effacer les données quand l'appareil manque de place.
 * Le navigateur décide seul ; un refus n'empêche rien.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}

export interface StorageStatus {
  persisted: boolean;
  usedBytes: number | null;
}

export async function readStorageStatus(): Promise<StorageStatus> {
  try {
    const [persisted, estimate] = await Promise.all([
      navigator.storage?.persisted?.() ?? false,
      navigator.storage?.estimate?.() ?? null,
    ]);
    return { persisted, usedBytes: estimate?.usage ?? null };
  } catch {
    return { persisted: false, usedBytes: null };
  }
}
