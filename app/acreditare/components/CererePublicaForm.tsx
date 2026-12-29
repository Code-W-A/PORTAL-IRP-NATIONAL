"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doc, getDoc } from "firebase/firestore";
import { initFirebase } from "@/lib/firebase";
import { getStructuriForJudet, JUDETE } from "@/lib/judete";
import { isoToday } from "@/lib/acreditari";
import { newCerereId } from "@/lib/acreditariFisiere";
import { acrLog, acrLogError } from "@/lib/acreditareClientLog";
import { cerereDinFormular, denumireStructura, FORMULAR_GOL, structuraDinCheie } from "@/lib/formularAcreditare";
import { gdprNoteText } from "../gdpr-note";
import { BaraTrimitere, FormularFoaie } from "./FormularFoaie";
import { PozeLegitimatie, usePozeLegitimatie } from "./PozeLegitimatie";
import { SignaturePad } from "./SignaturePad";
import { StructuriMultiSelect, type StructuraOption } from "./StructuriMultiSelect";

/** The accreditation form as filled in by a journalist, without an account. */
export function CererePublicaForm() {
  const { db } = initFirebase();
  // Chosen once, so that sending again after a lost connection cannot create a second cerere.
  const [cerereId] = useState(() => newCerereId(db));

  const [formular, setFormular] = useState(FORMULAR_GOL);
  const legitimatie = usePozeLegitimatie();
  const [semnatura, setSemnatura] = useState<Blob | null>(null);
  const [notaCitita, setNotaCitita] = useState(false);
  const [arataNota, setArataNota] = useState(false);

  const [cheiStructuri, setCheiStructuri] = useState<string[]>([]);
  const [alegeStructuri, setAlegeStructuri] = useState(false);
  const [optiuni, setOptiuni] = useState<StructuraOption[] | null>(null);

  const [seTrimite, setSeTrimite] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  const [trimisa, setTrimisa] = useState(false);

  // The link sent by an institution carries its structure: /acreditare?structuri=DB:ISU
  useEffect(() => {
    const dinLink = new URLSearchParams(window.location.search).get("structuri") || "";
    const chei = dinLink.split(",").flatMap((cheie) => structuraDinCheie(cheie)?.key || []);
    setCheiStructuri(Array.from(new Set(chei)));
    setAlegeStructuri(chei.length === 0);
    setFormular((f) => ({ ...f, text: { ...f.text, dataFormular: isoToday() } }));
  }, []);

  // Only structures with a registered owner receive cereri. One read each, so only when choosing.
  useEffect(() => {
    if (!alegeStructuri || optiuni) return;
    let alive = true;
    const toate = JUDETE.flatMap((j) => getStructuriForJudet(j.id).flatMap((s) => structuraDinCheie(`${j.id}_${s}`) || []));
    Promise.all(
      toate.map(async (s) => {
        const owner = await getDoc(doc(db, `Judete/${s.judetId}/Structuri/${s.structuraId}/Settings/owner`));
        return owner.exists() ? [s] : [];
      })
    )
      .then((gasite) => {
        if (alive) setOptiuni(gasite.flat().sort((a, b) => a.label.localeCompare(b.label, "ro")));
      })
      .catch((err) => {
        acrLogError("public-form", "structuri_failed", err);
        if (alive) setEroare("Nu am putut încărca lista structurilor. Reîncarcă pagina.");
      });
    return () => {
      alive = false;
    };
  }, [db, alegeStructuri, optiuni]);

  const structuri = cheiStructuri.flatMap((cheie) => structuraDinCheie(cheie) || []);
  const { text } = formular;
  const lipsa = [
    structuri.length === 0 && "structura la care ceri acreditarea",
    !text.institutie.trim() && "denumirea instituției",
    !text.numePrenume.trim() && "numele și prenumele",
    !text.nrLegitimatie.trim() && "numărul legitimației de presă",
    !formular.norme && "acordul privind normele de acces",
    legitimatie.poze.length === 0 && "fotografia legitimației",
    !semnatura && "semnătura",
    !notaCitita && "nota de informare",
  ].filter((x) => x !== false);

  async function trimite(e: FormEvent) {
    e.preventDefault();
    if (lipsa.length || !semnatura || legitimatie.sePregatesc || seTrimite) return;
    setSeTrimite(true);
    setEroare(null);
    acrLog("public-form", "submit_start", { structuriCount: structuri.length });
    try {
      const date = new FormData();
      date.set(
        "cerere",
        JSON.stringify({
          id: cerereId,
          structuraKeys: structuri.map((s) => s.key),
          ...cerereDinFormular(formular),
          norme: formular.norme,
          gdpr: notaCitita,
        })
      );
      for (const poza of legitimatie.poze) date.append("legitimatie", poza.blob, poza.name);
      date.set("semnatura", semnatura, "semnatura.png");

      const res = await fetch("/api/acreditari/cereri", { method: "POST", body: date });
      const raspuns = await res.json().catch(() => null);
      if (!res.ok || !raspuns?.ok) {
        acrLogError("public-form", "refused", null, { status: res.status, requestId: raspuns?.requestId || null });
        setEroare(raspuns?.error || "Cererea nu a putut fi trimisă. Încearcă din nou peste câteva minute.");
        return;
      }
      acrLog("public-form", "ok", { cerereId });
      setTrimisa(true);
    } catch (err) {
      acrLogError("public-form", "failed", err);
      setEroare("Cererea nu a putut fi trimisă. Verifică legătura la internet și încearcă din nou.");
    } finally {
      setSeTrimite(false);
    }
  }

  if (trimisa) {
    return (
      <div className="mx-auto max-w-[54rem] rounded-3xl border border-emerald-200 bg-white p-6 shadow-xl sm:p-8">
        <h1 className="text-2xl font-bold text-gray-900">Cererea a fost trimisă</h1>
        <p className="mt-2 text-gray-700">
          Cererea a ajuns la {structuri.map((s) => s.label).join(", ")}.
          {text.email.trim() && ` După aprobare, acreditarea vine pe adresa ${text.email.trim()}.`}
        </p>
        <p className="mt-4 text-sm text-gray-600">
          ID cerere: <span className="font-mono text-gray-900">{cerereId}</span>
        </p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 text-blue-700 hover:underline">
          Completează alt formular
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={trimite} className="space-y-6">
      <div className="mx-auto max-w-[54rem]">
        {alegeStructuri ? (
          <>
            <StructuriMultiSelect
              options={optiuni || []}
              selectedKeys={cheiStructuri}
              onChange={setCheiStructuri}
              disabled={!optiuni}
            />
            {!optiuni && !eroare && <p className="mt-2 text-sm text-gray-600">Se încarcă lista structurilor...</p>}
          </>
        ) : (
          structuri.length > 0 && (
            <p className="text-sm text-gray-700">
              Cererea se trimite la: <b>{structuri.map((s) => s.label).join(", ")}</b>.{" "}
              <button type="button" onClick={() => setAlegeStructuri(true)} className="text-blue-700 hover:underline">
                Trimite și la alte structuri
              </button>
            </p>
          )
        )}
      </div>

      <FormularFoaie
        value={formular}
        onChange={setFormular}
        structuri={structuri.map((s) => denumireStructura(s.judetId, s.structuraId))}
        completatDeJurnalist
        legitimatie={<PozeLegitimatie {...legitimatie} />}
        semnatura={<SignaturePad onChange={setSemnatura} />}
      />

      <div className="mx-auto max-w-[54rem] text-sm">
        <label className="flex cursor-pointer items-start gap-3 text-gray-900">
          <input
            type="checkbox"
            checked={notaCitita}
            onChange={(e) => setNotaCitita(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          Am citit și am înțeles nota de informare privind prelucrarea datelor personale.
        </label>
        <button type="button" onClick={() => setArataNota(true)} className="ml-7 mt-1 text-blue-700 hover:underline">
          Citește nota de informare
        </button>
      </div>

      <BaraTrimitere
        lipsa={lipsa}
        eroare={eroare}
        ocupat={seTrimite ? "Se trimite..." : legitimatie.sePregatesc && "Se pregătește fotografia..."}
        text="Trimite cererea"
      />

      {arataNota && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Notă de informare"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setArataNota(false)}
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="max-h-[75vh] overflow-auto whitespace-pre-wrap p-6 text-sm leading-relaxed text-gray-900">
              {gdprNoteText(structuri.map((s) => s.key))}
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setArataNota(false)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Închide
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotaCitita(true);
                  setArataNota(false);
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Am citit
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
