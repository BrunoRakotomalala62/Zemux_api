import test from "node:test";
import assert from "node:assert/strict";
import { assertStillFree, isFree, resetPricingForTests } from "../src/pricing.js";

const config = { zenmuxBaseUrl: "https://zenmux.test/v1" };
const price = (value) => ({ prompt: [{ value: 0 }], completion: [{ value }] });
const catalogue = (data) => async () => new Response(JSON.stringify({ data }), { status: 200 });

test.beforeEach(() => resetPricingForTests());

test("un tarif non nul ou absent n'est jamais considéré comme gratuit", () => {
  assert.equal(isFree({ pricings: price(0) }), true);
  assert.equal(isFree({ pricings: price(0.1) }), false);
  assert.equal(isFree({}), false);
});

test("un modèle devenu payant ou retiré est refusé", async () => {
  const fetchImpl = catalogue([{ id: "a", pricings: price(0) }, { id: "b", pricings: price(1) }]);
  await assertStillFree("a", config, fetchImpl);
  await assert.rejects(assertStillFree("b", config, fetchImpl), { code: "model_no_longer_free" });
  await assert.rejects(assertStillFree("c", config, fetchImpl), { code: "zenmux_model_unavailable" });
});

test("un catalogue injoignable ne bloque pas les modèles de la liste blanche", async () => {
  await assertStillFree("a", config, async () => { throw new Error("réseau"); });
});
