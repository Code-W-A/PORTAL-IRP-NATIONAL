import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

import { GDPR_NOTE_VERSION } from "@/app/acreditare/gdpr-note";
import { cereriFisierPath } from "@/lib/acreditari";
import {
  CerereInvalida,
  parseCererePublica,
  parseFisiereCererePublica,
  type FisierPrimit,
} from "@/lib/server/acreditareCererePublica";
import {
  createAcreditareLogger,
  errorLogFields,
  newAcreditareRequestId,
} from "@/lib/server/acreditareLogger";
import { getFirebaseAdmin } from "@/lib/server/firebaseAdmin";

export const runtime = "nodejs";

/** Anyone can send this form, so one structure accepts a limited number of requests per hour. */
const MAX_CERERI_PE_ORA = 60;

/**
 * Receives the public accreditation form. Journalists have no account, and the database only accepts
 * writes from signed-in users, so the server saves the request for them.
 */
export async function POST(req: Request) {
  const requestId = newAcreditareRequestId("acr_cerere_publica");
  const logger = createAcreditareLogger({ area: "cerere-publica", requestId });
  try {
    const form = await req.formData().catch(() => null);
    if (!form) throw new CerereInvalida("Formularul nu a ajuns complet. Încearcă din nou.");
    const cerere = parseCererePublica(String(form.get("cerere") || ""));
    const { legitimatii, semnatura } = await parseFisiereCererePublica(form);
    const { db } = getFirebaseAdmin();
    const cereri = db.collection("CereriAcreditare");

    for (const s of cerere.structuri) {
      const owner = await db.doc(`Judete/${s.judetId}/Structuri/${s.structuraId}/Settings/owner`).get();
      if (!owner.exists) throw new CerereInvalida(`${s.label} nu primește cereri prin acest formular.`);
      const recente = await cereri
        .where("structuraKeys", "array-contains", s.key)
        .where("submittedAt", ">", Timestamp.fromMillis(Date.now() - 60 * 60 * 1000))
        .orderBy("submittedAt", "desc")
        .count()
        .get()
        .then((r) => r.data().count)
        .catch((e) => {
          logger.error("limit_check_failed", errorLogFields(e));
          return 0;
        });
      if (recente >= MAX_CERERI_PE_ORA) {
        logger.warn("too_many_requests", { structura: s.key, recente });
        return NextResponse.json(
          { error: "S-au primit prea multe cereri în ultima oră. Încearcă din nou mai târziu.", requestId },
          { status: 429 }
        );
      }
    }

    const now = FieldValue.serverTimestamp();
    const batch = db.batch();
    const adaugaFisier = (nume: string, f: FisierPrimit) => {
      const path = cereriFisierPath(cerere.id, nume);
      batch.create(db.doc(path), { ...f, createdAt: now });
      return { path, name: f.name, contentType: f.contentType, size: f.size };
    };
    // create() fails when the id exists: a request sent twice is stored once and never overwritten.
    batch.create(cereri.doc(cerere.id), {
      structuri: cerere.structuri.map((s) => ({ judetId: s.judetId, structuraId: s.structuraId, display: s.label })),
      structuraKeys: cerere.structuri.map((s) => s.key),
      statusByStructura: Object.fromEntries(cerere.structuri.map((s) => [s.key, { status: "pending" }])),
      media: cerere.media,
      jurnalist: cerere.jurnalist,
      formular: cerere.formular,
      consimtamant: { norme: true, gdpr: true, gdprVersion: GDPR_NOTE_VERSION, gdprAcceptedAt: now },
      attachments: {
        legitimatie: legitimatii.map((f, i) => adaugaFisier(`legitimatie_${i + 1}`, f)),
        semnatura: adaugaFisier("semnatura", semnatura),
      },
      createdAt: now,
      submittedAt: now,
      attachmentsUploadedAt: now,
    });
    try {
      await batch.commit();
    } catch (e: any) {
      if (e?.code !== 6 /* ALREADY_EXISTS */) throw e;
      logger.info("already_saved", { cerereId: cerere.id });
    }

    logger.info("ok", { cerereId: cerere.id, structuri: cerere.structuri.length, poze: legitimatii.length });
    return NextResponse.json({ ok: true, id: cerere.id, requestId });
  } catch (e: any) {
    if (e instanceof CerereInvalida) {
      logger.warn("invalid", { message: e.message });
      return NextResponse.json({ error: e.message, requestId }, { status: 400 });
    }
    logger.error("failed", errorLogFields(e));
    return NextResponse.json(
      { error: "Cererea nu a putut fi trimisă. Încearcă din nou peste câteva minute.", requestId },
      { status: 500 }
    );
  }
}
