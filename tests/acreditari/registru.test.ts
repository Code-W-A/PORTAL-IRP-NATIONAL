import assert from "node:assert/strict";
import { test } from "node:test";
import { isCompatibleJurnalistRecord } from "../../lib/acreditari";

const ana = { nume: "Popescu Ana", legit: "A-1", email: "redactie@example.invalid", telefon: "0245 000 000", redactie: "Ziarul Test" };

test("a colleague using the newsroom's email and phone is another person", () => {
  assert.equal(isCompatibleJurnalistRecord(ana, { ...ana, nume: "Ionescu Dan", legit: "A-2" }), false);
  assert.equal(isCompatibleJurnalistRecord(ana, { ...ana, nume: "Ionescu Dan", legit: "A-2", telefon: "" }), false);
});

test("the same person is recognised after a correction", () => {
  assert.equal(isCompatibleJurnalistRecord(ana, { ...ana, legit: "A-9" }), true, "new press card");
  assert.equal(isCompatibleJurnalistRecord(ana, { ...ana, nume: "Ionescu Ana" }), true, "new name on the same card");
  assert.equal(isCompatibleJurnalistRecord(ana, { ...ana, nume: "Ana Popescu-Ionescu", legit: "A-9" }), true, "second surname and new card");
});
