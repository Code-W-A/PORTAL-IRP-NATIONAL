"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { initFirebase } from "@/lib/firebase";
import {
  acreditareCounterField,
  ddmmyyyySlashFromIso,
  isoFromDdMmYyyy,
  isoToday,
  lastNumarFromSettings,
  lastUsedNumar,
  normalizeLegitimatieAttachments,
  normalizeSex,
  numberingStartsAtOne,
  parseAcreditareNumar,
  resolveAcreditareFieldsForStructura,
  yearFromDateLabel,
  type AcreditareNumbering,
} from "@/lib/acreditari";
import { adaugaLegitimatii, newCerereId } from "@/lib/acreditariFisiere";
import { acrLog, acrLogError } from "@/lib/acreditareClientLog";
import {
  cerereDinFormular,
  denumireStructura,
  FORMULAR_GOL,
  formularDinCerere,
  structuraDinCheie,
} from "@/lib/formularAcreditare";
import { BaraTrimitere, FormularFoaie } from "./FormularFoaie";
import { PozeLegitimatie, usePozeLegitimatie } from "./PozeLegitimatie";

const digitsOnly = (v: string) => v.replace(/\D+/g, "");

const STIL_CAMP_CARD =
  "w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 read-only:bg-gray-50";

type Props = {
  /** Structure of the signed-in user, like DB_ISU. */
  structuraKey: string;
  /** Cerere to edit; without it, saving creates a new one. */
  cerereId?: string;
};

/** The official form as filled in by the institution, usually copied from a paper one it received. */
export function CerereAcreditareForm({ structuraKey, cerereId }: Props) {
  const { db } = initFirebase();
  const structura = useMemo(() => structuraDinCheie(structuraKey), [structuraKey]);
  // Chosen once, so that saving again after a lost connection cannot create a second cerere.
  const [idNou] = useState(() => newCerereId(db));

  const [formular, setFormular] = useState(FORMULAR_GOL);
  const [sex, setSex] = useState<"" | "F" | "M">("");
  const legitimatie = usePozeLegitimatie();
  /** The cerere being edited, as stored. */
  const [cerereInitiala, setCerereInitiala] = useState<Record<string, any> | null>(null);

  const [acrDateIso, setAcrDateIso] = useState(isoToday);
  /** Number this cerere already has; it only holds for the year it was given in. */
  const [acrOwnNumar, setAcrOwnNumar] = useState<{ numar: string; year: number } | null>(null);
  const [acrManualEdit, setAcrManualEdit] = useState(false);
  const [acrManualDigits, setAcrManualDigits] = useState("");
  const [acrNumbering, setAcrNumbering] = useState<AcreditareNumbering | null>(null);
  const [acrStartNumarText, setAcrStartNumarText] = useState("");

  const [seSalveaza, setSeSalveaza] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  const [salvata, setSalvata] = useState<{ id: string; numar: string; data: string } | null>(null);

  // Every year has its own series, so the number follows the date.
  const acrYear = yearFromDateLabel(acrDateIso) ?? new Date().getFullYear();
  const acrFixedNumar = acrOwnNumar?.year === acrYear ? acrOwnNumar.numar : "";
  const acrLastNumar = useMemo(() => lastUsedNumar(acrNumbering, acrYear), [acrNumbering, acrYear]);
  const acrNextNumar = acrNumbering ? acrLastNumar + 1 : null;
  const acrNumarNeedsInit = !!acrNumbering && acrLastNumar <= 0 && !numberingStartsAtOne(acrYear);

  useEffect(() => {
    if (!cerereId) return;
    let alive = true;
    (async () => {
      try {
        const cerere = (await getDoc(doc(db, "CereriAcreditare", cerereId))).data();
        if (!alive) return;
        if (!cerere) {
          setEroare("Cererea selectată nu există sau nu poate fi citită.");
          return;
        }
        setFormular(formularDinCerere(cerere));
        setSex(normalizeSex(cerere.jurnalist?.sex));
        const { numar, data } = resolveAcreditareFieldsForStructura(cerere, structuraKey);
        if (numar) setAcrOwnNumar({ numar, year: yearFromDateLabel(data) ?? new Date().getFullYear() });
        const dataIso = isoFromDdMmYyyy(data);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) setAcrDateIso(dataIso);
        setCerereInitiala(cerere);
      } catch (err) {
        acrLogError("creaza-complex", "load_failed", err, { cerereId });
        if (alive) setEroare("Nu am putut încărca cererea pentru editare. Reîncarcă pagina.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [db, cerereId, structuraKey]);

  const seIncarca = Boolean(cerereId) && !cerereInitiala;
  const areNevoieDeNumar = !seIncarca && !acrFixedNumar && !acrNumbering;
  useEffect(() => {
    if (!structura || !areNevoieDeNumar) return;
    let alive = true;
    (async () => {
      try {
        const base = `Judete/${structura.judetId}/Structuri/${structura.structuraId}`;
        const [settings, acreditari] = await Promise.all([
          getDoc(doc(db, `${base}/Settings/general`)),
          // Full collection scan: last-N by createdAt can miss older docs with a higher number.
          getDocs(collection(db, `${base}/Acreditari`)),
        ]);
        if (alive) setAcrNumbering({ settings: settings.data() || {}, acreditari: acreditari.docs.map((d) => d.data()) });
      } catch (err) {
        acrLogError("creaza-complex", "numbering_failed", err);
        if (alive) setEroare("Nu am putut citi ultimul număr de acreditare. Reîncarcă pagina.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [db, structura, areNevoieDeNumar]);

  const numarCompletat = acrManualEdit
    ? parseAcreditareNumar(acrManualDigits)
    : acrFixedNumar || (acrNumarNeedsInit ? parseAcreditareNumar(acrStartNumarText) : acrNextNumar);
  const { text } = formular;
  const lipsa = [
    !text.institutie.trim() && "denumirea instituției",
    !text.numePrenume.trim() && "numele și prenumele",
    !text.nrLegitimatie.trim() && "numărul legitimației de presă",
    !acrDateIso && "data acreditării",
    !numarCompletat && "numărul acreditării",
  ].filter((x) => x !== false);

  /** Takes the number out of the structure's series, so that nobody else is offered the same one. */
  async function rezervaNumar(judetId: string, structuraId: string): Promise<string> {
    if (!acrManualEdit && acrFixedNumar) return acrFixedNumar;
    const settingsRef = doc(db, `Judete/${judetId}/Structuri/${structuraId}/Settings/general`);
    const counterField = acreditareCounterField(acrYear);
    const numar = await runTransaction(db, async (tx) => {
      const last = Math.max(lastNumarFromSettings((await tx.get(settingsRef)).data(), acrYear), acrLastNumar);
      if (acrManualEdit) {
        const manual = parseAcreditareNumar(acrManualDigits)!;
        tx.set(settingsRef, { [counterField]: Math.max(last, manual) }, { merge: true });
        return manual;
      }
      const next = last > 0 || numberingStartsAtOne(acrYear) ? last + 1 : parseAcreditareNumar(acrStartNumarText)!;
      tx.set(settingsRef, { [counterField]: next }, { merge: true });
      return next;
    });
    // Kept if saving fails below: the next try uses the same number.
    setAcrOwnNumar({ numar: String(numar), year: acrYear });
    return String(numar);
  }

  async function salveaza(e: FormEvent) {
    e.preventDefault();
    if (!structura || lipsa.length || legitimatie.sePregatesc || seSalveaza) return;
    if (!confirm("Sigur vrei să salvezi această cerere de acreditare?")) {
      acrLog("creaza-complex", "cancelled_confirm");
      return;
    }
    setSeSalveaza(true);
    setEroare(null);
    acrLog("creaza-complex", "submit_start", { cerereId: cerereId || null });
    try {
      const { key, judetId, structuraId, label } = structura;
      const numar = await rezervaNumar(judetId, structuraId);
      const data = ddmmyyyySlashFromIso(acrDateIso);
      const id = cerereId || idNou;
      const cerere = cerereDinFormular(formular);
      const jurnalist = { ...cerere.jurnalist, ...(sex && { sex }) };
      const now = serverTimestamp();

      const batch = writeBatch(db);
      const poze = legitimatie.poze.length ? await adaugaLegitimatii(batch, db, id, legitimatie.poze) : null;
      const ref = doc(db, "CereriAcreditare", id);
      if (cerereInitiala) {
        const structuraKeys = Array.isArray(cerereInitiala.structuraKeys) ? cerereInitiala.structuraKeys : [];
        batch.update(ref, {
          ...cerere,
          jurnalist,
          "consimtamant.norme": formular.norme,
          // The other structures of the same cerere have their own number and decision.
          [`statusByStructura.${key}.acreditareNumar`]: numar,
          [`statusByStructura.${key}.acreditareData`]: data,
          ...(structuraKeys.length <= 1 && { acreditare: { numar, data } }),
          ...(poze && { "attachments.legitimatie": poze, attachmentsUploadedAt: now }),
          updatedAt: now,
        });
      } else {
        batch.set(ref, {
          ...cerere,
          jurnalist,
          structuri: [{ judetId, structuraId, display: label }],
          structuraKeys: [key],
          statusByStructura: { [key]: { status: "pending", acreditareNumar: numar, acreditareData: data } },
          acreditare: { numar, data },
          consimtamant: { norme: formular.norme },
          attachments: poze && { legitimatie: poze },
          ...(poze && { attachmentsUploadedAt: now }),
          createdAt: now,
          submittedAt: now,
        });
      }
      await batch.commit();
      acrLog("creaza-complex", "ok", { cerereId: id, updated: Boolean(cerereInitiala), poze: poze?.length || 0 });
      setSalvata({ id, numar, data });
    } catch (err) {
      acrLogError("creaza-complex", "failed", err);
      setEroare("Cererea nu a putut fi salvată. Încearcă din nou.");
    } finally {
      setSeSalveaza(false);
    }
  }

  if (!structura) return <p className="text-sm text-red-800">Structura curentă nu este validă.</p>;

  if (salvata) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-bold text-gray-900">Cererea a fost salvată</h2>
        <p className="mt-2 text-gray-700">
          Acreditare nr. {salvata.numar} din {salvata.data}. O poți aproba din „Cereri acreditare”.
        </p>
        <p className="mt-2 text-sm text-gray-600">
          ID cerere: <span className="font-mono text-gray-900">{salvata.id}</span>
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="/acreditari/cereri" className="rounded-xl bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700">
            Vezi „Cereri acreditare”
          </a>
          <a
            href="/acreditari/creaza?tab=cerere"
            className="rounded-xl border border-gray-200 px-5 py-3 font-medium text-gray-700 hover:bg-gray-50"
          >
            Completează alt formular
          </a>
        </div>
      </div>
    );
  }

  // Saving is only possible with the cerere loaded; otherwise it would create a new one.
  if (seIncarca) return <p className="text-sm text-gray-700">{eroare || "Se încarcă cererea..."}</p>;

  return (
    <form onSubmit={salveaza} className="space-y-6">
      <section className="mx-auto max-w-[54rem] rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-900">Acreditarea care se emite (nu apare în formular)</h2>
        <p className="mt-1 text-xs text-gray-600">
          Numerotarea pornește de la 1 în fiecare an, după data acreditării, și crește automat cu 1.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="acreditare-data" className="mb-1 block text-sm font-medium text-gray-700">
              Data acreditării *
            </label>
            <input
              id="acreditare-data"
              type="date"
              min="2000-01-01"
              max="2099-12-31"
              value={acrDateIso}
              onChange={(e) => setAcrDateIso(e.target.value)}
              className={STIL_CAMP_CARD}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="acreditare-numar" className="text-sm font-medium text-gray-700">
                Nr. acreditare *
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!acrManualEdit) setAcrManualDigits(digitsOnly(acrFixedNumar) || String(acrNextNumar || ""));
                  setAcrManualEdit(!acrManualEdit);
                }}
                className="text-xs text-blue-700 hover:underline"
              >
                {acrManualEdit ? "Număr automat" : "Editează manual"}
              </button>
            </div>
            {acrManualEdit ? (
              <input
                id="acreditare-numar"
                inputMode="numeric"
                value={acrManualDigits}
                onChange={(e) => setAcrManualDigits(digitsOnly(e.target.value))}
                placeholder="Doar cifre"
                className={STIL_CAMP_CARD}
              />
            ) : acrNumarNeedsInit && !acrFixedNumar ? (
              <>
                <input
                  id="acreditare-numar"
                  value={acrStartNumarText}
                  onChange={(e) => setAcrStartNumarText(e.target.value)}
                  placeholder="Ex: 2.560.588"
                  className={STIL_CAMP_CARD}
                />
                <p className="mt-1 text-xs text-gray-500">Prima acreditare: scrie numărul de start.</p>
              </>
            ) : (
              <input
                id="acreditare-numar"
                readOnly
                value={acrFixedNumar || String(acrNextNumar || "")}
                placeholder="Se calculează..."
                className={STIL_CAMP_CARD}
              />
            )}
          </div>
          <div>
            <label htmlFor="acreditare-apelativ" className="mb-1 block text-sm font-medium text-gray-700">
              Pe acreditare scrie
            </label>
            <select
              id="acreditare-apelativ"
              value={sex}
              onChange={(e) => setSex(normalizeSex(e.target.value))}
              className={STIL_CAMP_CARD}
            >
              <option value="">doamna/domnul</option>
              <option value="F">doamna</option>
              <option value="M">domnul</option>
            </select>
          </div>
        </div>
      </section>

      <FormularFoaie
        value={formular}
        onChange={setFormular}
        structuri={[denumireStructura(structura.judetId, structura.structuraId)]}
        legitimatie={
          <PozeLegitimatie
            {...legitimatie}
            existente={normalizeLegitimatieAttachments(cerereInitiala?.attachments).length}
          />
        }
        semnatura={
          <p className="font-sans text-sm text-gray-600">
            {cerereInitiala?.attachments?.semnatura?.path
              ? "Semnătura este salvată cu cererea."
              : "Se află pe formularul primit pe hârtie sau scanat."}
          </p>
        }
      />

      <BaraTrimitere
        lipsa={lipsa}
        eroare={eroare}
        ocupat={seSalveaza ? "Se salvează..." : legitimatie.sePregatesc && "Se pregătește fotografia..."}
        text="Salvează cererea"
      />
    </form>
  );
}
