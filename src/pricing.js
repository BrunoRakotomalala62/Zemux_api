import { HttpError } from "./errors.js";

const CACHE_MS = 60 * 60 * 1000;
let cache = { at: 0, prices: null };

/** Vrai si tous les tarifs publiés du modèle valent zéro. */
export function isFree(entry) {
  const lists = Object.values(entry?.pricings ?? {});
  return lists.length > 0
    && lists.flat().every((price) => Number(price?.value) === 0);
}

/**
 * Garde-fou : un modèle gratuit peut devenir payant du jour au lendemain.
 * Le catalogue public est relu au plus une fois par heure ; s'il est
 * injoignable, la liste blanche du code reste la seule règle.
 */
export async function assertStillFree(model, config, fetchImpl = globalThis.fetch) {
  if (!cache.prices || Date.now() - cache.at > CACHE_MS) {
    try {
      const response = await fetchImpl(`${config.zenmuxBaseUrl}/models`, {
        signal: AbortSignal.timeout(6000),
      });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload?.data)) throw new Error("catalogue invalide");
      cache = { at: Date.now(), prices: new Map(payload.data.map((m) => [m.id, isFree(m)])) };
    } catch {
      if (!cache.prices) return;
    }
  }
  if (!cache.prices.has(model)) {
    throw new HttpError(503, "zenmux_model_unavailable", "ZenMux ne propose plus ce modèle.");
  }
  if (!cache.prices.get(model)) {
    throw new HttpError(503, "model_no_longer_free", "ZenMux a rendu ce modèle payant : il est désactivé.");
  }
}

export function resetPricingForTests() {
  cache = { at: 0, prices: null };
}
