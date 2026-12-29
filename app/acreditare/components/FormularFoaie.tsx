"use client";

import type { ChangeEvent, CSSProperties, Dispatch, InputHTMLAttributes, ReactNode, SetStateAction } from "react";
import {
  FUNCTII,
  numeTipDocument,
  STRUCTURILE_SELECTATE,
  TEXT_FOTOCOPIE,
  TEXT_NOTA_DATE,
  textNorme,
  textPrelucrareDate,
  TIP_MEDIA,
  type CampFormular,
  type DateFormular,
  type DenumireStructura,
} from "@/lib/formularAcreditare";

const idCamp = (camp: CampFormular) => `acr-${camp}`;

const STIL_CAMP =
  "min-w-0 max-w-full border-b border-gray-500 bg-[#e8edf9] px-2 py-1 text-base text-black outline-none placeholder:text-gray-500 focus:bg-white focus:ring-2 focus:ring-blue-600";

function Camp({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${STIL_CAMP} ${className}`} />;
}

function Obligatoriu() {
  return (
    <span className="text-red-700" title="Câmp obligatoriu">
      {" *"}
    </span>
  );
}

function Banda({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-2.5 mt-6 bg-[#767171] px-2 text-center text-xl font-bold leading-8 tracking-wide text-white">
      {children}
    </h2>
  );
}

/** `etichete`: width of the label column, as on the printed form. */
function Tabel({ etichete, children }: { etichete: string; children: ReactNode }) {
  return (
    <div className="divide-y divide-black border border-black" style={{ "--etichete": etichete } as CSSProperties}>
      {children}
    </div>
  );
}

function Rand({
  eticheta,
  camp,
  obligatoriu,
  children,
}: {
  eticheta: string;
  /** The field that the label belongs to, when the row has a main one. */
  camp?: CampFormular;
  obligatoriu?: boolean;
  children: ReactNode;
}) {
  const text = (
    <>
      {eticheta}
      {obligatoriu && <Obligatoriu />}
    </>
  );
  return (
    <div className="sm:grid sm:grid-cols-[var(--etichete)_1fr] sm:divide-x sm:divide-black">
      <div className="flex items-center px-2 pt-2 font-bold sm:py-1">
        {camp ? <label htmlFor={idCamp(camp)}>{text}</label> : <span>{text}</span>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 p-2">{children}</div>
    </div>
  );
}

type Props = {
  value: DateFormular;
  onChange: Dispatch<SetStateAction<DateFormular>>;
  /** The structures the form is sent to. */
  structuri: DenumireStructura[];
  /** Filled in by the journalist, not copied by the institution from a paper form. */
  completatDeJurnalist?: boolean;
  /** Attaches the copy of the press card. */
  legitimatie: ReactNode;
  semnatura: ReactNode;
};

/** The official accreditation form, one page: same titles, rows, order and texts as the printed one. */
export function FormularFoaie({ value, onChange, structuri, completatDeJurnalist, legitimatie, semnatura }: Props) {
  const structura = structuri.length === 1 ? structuri[0] : STRUCTURILE_SELECTATE;

  const camp = (cheie: CampFormular) => ({
    id: idCamp(cheie),
    value: value.text[cheie],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const text = e.target.value;
      onChange((f) => ({ ...f, text: { ...f.text, [cheie]: text } }));
    },
  });

  const casete = (grup: "tipMedia" | "functii", optiuni: ReadonlyArray<readonly [string, string]>, altceva: CampFormular) => (
    <>
      <div className="flex flex-wrap gap-x-2 gap-y-1 font-bold">
        {optiuni.map(([cheie, nume]) => (
          <label key={cheie} className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap">
            {nume}
            <input
              type="checkbox"
              checked={value[grup][cheie] === true}
              onChange={(e) => {
                const bifat = e.target.checked;
                onChange((f) => ({ ...f, [grup]: { ...f[grup], [cheie]: bifat } }));
              }}
              className="h-4 w-4 accent-black"
            />
            ;
          </label>
        ))}
      </div>
      <div className="flex w-full flex-wrap items-center gap-2">
        <label htmlFor={idCamp(altceva)}>
          <b>Altceva</b> (de specificat):
        </label>
        <Camp {...camp(altceva)} className="min-w-40 flex-1" />
      </div>
    </>
  );

  const telefoane = (campuri: ReadonlyArray<readonly [string, CampFormular]>, al: string) =>
    campuri.map(([nume, cheie]) => (
      <span key={cheie} className="flex min-w-40 flex-1 items-center gap-1.5">
        <label htmlFor={idCamp(cheie)}>{nume}:</label>
        <Camp {...camp(cheie)} type="tel" aria-label={`${nume} ${al}`} className="w-full" />
      </span>
    ));

  const tipuriDocument = Array.from(new Set(["CI", "Pașaport", value.text.tipDocument]));

  return (
    <div
      className="mx-auto max-w-[54rem] border border-gray-300 bg-white px-4 py-8 text-base leading-snug text-black shadow-sm sm:px-12 sm:py-12"
      style={{ fontFamily: '"Times New Roman", Tinos, "Liberation Serif", Times, serif' }}
    >
      <h1 className="text-center text-2xl font-bold leading-snug tracking-wide">
        Formular de acreditare
        <br />
        la
        {(structuri.length ? structuri : [STRUCTURILE_SELECTATE]).map((s) => (
          <span key={s.nume} className="block text-xl">
            {s.nume}
          </span>
        ))}
      </h1>

      <Banda>Date instituție media</Banda>
      <Tabel etichete="21.5%">
        <Rand eticheta="Tip media:">{casete("tipMedia", TIP_MEDIA, "mediaAltceva")}</Rand>
        <Rand eticheta="Denumirea instituției / CUI:" camp="institutie" obligatoriu>
          <Camp {...camp("institutie")} className="min-w-48 flex-[3]" />
          <span>/</span>
          <Camp {...camp("cui")} placeholder="CUI" aria-label="CUI" className="min-w-32 flex-1" />
        </Rand>
        <Rand eticheta="Adresa instituției:" camp="institutieAdresa">
          <Camp {...camp("institutieAdresa")} className="w-full" />
        </Rand>
        <Rand eticheta="E-mail:" camp="institutieEmail">
          {/* A paper form may hold two addresses, which the institution copies as they are. */}
          <Camp {...camp("institutieEmail")} type={completatDeJurnalist ? "email" : "text"} className="w-full" />
        </Rand>
        <Rand eticheta="Telefon:">
          {telefoane([["Fix", "institutieFix"], ["Fax", "institutieFax"], ["Mobil", "institutieMobil"]], "instituție")}
        </Rand>
        <Rand eticheta="Website:" camp="website">
          <Camp {...camp("website")} className="w-full" />
        </Rand>
      </Tabel>

      <Banda>
        Date personale<sup>1</sup> jurnalist
      </Banda>
      <Tabel etichete="26%">
        <Rand eticheta="Nume și prenume:" camp="numePrenume" obligatoriu>
          <Camp {...camp("numePrenume")} className="w-full" />
        </Rand>
        <Rand eticheta="Data și locul nașterii:">
          <Camp {...camp("dataNasterii")} type="date" min="1900-01-01" max="2099-12-31" aria-label="Data nașterii" />
          <Camp {...camp("locNastere")} placeholder="locul nașterii" aria-label="Locul nașterii" className="min-w-40 flex-1" />
        </Rand>
        <Rand eticheta="Cetățenia" camp="cetatenie">
          <Camp {...camp("cetatenie")} className="w-full" />
        </Rand>
        <Rand eticheta="Tip document, serie și număr:" camp="serieNumar">
          <span>(pașaport/carte de identitate):</span>
          <select {...camp("tipDocument")} aria-label="Tip document" className={STIL_CAMP}>
            {tipuriDocument.map((tip) => (
              <option key={tip} value={tip}>
                {numeTipDocument(tip)}
              </option>
            ))}
          </select>
          <Camp {...camp("serieNumar")} placeholder="serie și număr" className="min-w-36 flex-1" />
        </Rand>
        <Rand eticheta="Adresa (opțional):" camp="adresa">
          <Camp {...camp("adresa")} className="w-full" />
        </Rand>
        <Rand eticheta="Nr. legitimație de presă / Data expirării:" camp="nrLegitimatie" obligatoriu>
          <Camp {...camp("nrLegitimatie")} className="min-w-40 flex-1" />
          <span>/</span>
          <Camp
            {...camp("expirareLegitimatie")}
            type="date"
            min="1900-01-01"
            max="2099-12-31"
            aria-label="Data expirării legitimației"
          />
        </Rand>
        <Rand eticheta="Funcția:">{casete("functii", FUNCTII, "functieAltceva")}</Rand>
        <Rand eticheta="E-mail:" camp="email">
          <Camp
            {...camp("email")}
            type="email"
            placeholder={completatDeJurnalist ? "aici primești acreditarea" : undefined}
            className="w-full"
          />
        </Rand>
        <Rand eticheta="Nr. de telefon:">
          {telefoane([["Fix", "fix"], ["Fax", "fax"], ["Mobil", "mobil"]], "jurnalist")}
        </Rand>
      </Tabel>

      <label className="mt-4 block cursor-pointer sm:text-justify">
        <input
          type="checkbox"
          checked={value.norme}
          onChange={(e) => {
            const norme = e.target.checked;
            onChange((f) => ({ ...f, norme }));
          }}
          className="mr-2 h-4 w-4 align-[-2px] accent-black"
        />
        {textNorme(structura)}
        {completatDeJurnalist && <Obligatoriu />}
      </label>
      <p className="mt-3 sm:text-justify">{textPrelucrareDate(structura)}</p>
      <p className="mt-3">
        {TEXT_FOTOCOPIE}
        {completatDeJurnalist && <Obligatoriu />}
      </p>
      {legitimatie}

      <div className="mt-8 grid gap-6 sm:grid-cols-[2fr_3fr]">
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-bold">
            <label htmlFor={idCamp("nrFormular")}>Nr.</label>
            <Camp {...camp("nrFormular")} className="w-44" />
          </div>
          <div className="flex items-center gap-2 font-bold">
            <label htmlFor={idCamp("dataFormular")}>Data:</label>
            <Camp {...camp("dataFormular")} type="date" min="1900-01-01" max="2099-12-31" />
          </div>
        </div>
        <div className="sm:pt-14">
          <div className="mb-2 font-bold">
            Semnătura și ștampila
            {completatDeJurnalist && <Obligatoriu />}
          </div>
          {semnatura}
        </div>
      </div>

      <hr className="mt-10 w-48 border-black" />
      <p className="mt-1 text-sm italic">
        <sup>1</sup> {TEXT_NOTA_DATE}
      </p>
    </div>
  );
}

/** Send button, with what is still missing written next to it. */
export function BaraTrimitere({
  lipsa,
  eroare,
  ocupat,
  text,
}: {
  lipsa: string[];
  eroare: string | null;
  /** Text shown while the form cannot be sent yet, for instance during saving. */
  ocupat: string | false;
  text: string;
}) {
  return (
    <div className="mx-auto max-w-[54rem] space-y-3">
      {eroare && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {eroare}
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-700">{lipsa.length > 0 && `Mai trebuie completat: ${lipsa.join(", ")}.`}</p>
        <button
          type="submit"
          disabled={lipsa.length > 0 || Boolean(ocupat)}
          className="shrink-0 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
        >
          {ocupat || text}
        </button>
      </div>
    </div>
  );
}
