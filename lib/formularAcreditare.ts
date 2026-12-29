import { getStructuriForJudet, JUDETE } from "@/lib/judete";

/** Texts and fields of the official accreditation form, shared by the web form and the PDF. */

export const TIP_MEDIA = [
  ["presaScrisa", "Presă scrisă"],
  ["tv", "TV"],
  ["radio", "Radio"],
  ["agentie", "Agenție de presă"],
  ["online", "Online"],
] as const;

export const FUNCTII = [
  ["redactor", "Redactor"],
  ["reporter", "Reporter"],
  ["fotoreporter", "Fotoreporter"],
  ["cameraman", "Cameraman"],
  ["tehnician", "Tehnician"],
] as const;

export type DenumireStructura = {
  nume: string;
  /** For "lista de contacte a ...". */
  genitiv: string;
};

export const STRUCTURILE_SELECTATE: DenumireStructura = {
  nume: "structurile selectate",
  genitiv: "structurilor selectate",
};

/** Full official name of a structure, as printed on the form. */
export function denumireStructura(judetId: string, structuraId: string): DenumireStructura {
  const judet = JUDETE.find((j) => j.id === judetId)?.name || judetId;
  const bucuresti = judetId === "B";
  const inspectoratul = (rest: string) => ({ nume: `Inspectoratul ${rest}`, genitiv: `Inspectoratului ${rest}` });
  const directia = (rest: string) => ({ nume: `Direcția Generală ${rest}`, genitiv: `Direcției Generale ${rest}` });

  switch (structuraId) {
    case "ISU":
      if (judetId === "DB") return inspectoratul("pentru Situații de Urgență ”Basarab I” al județului Dâmbovița");
      return inspectoratul(
        `pentru Situații de Urgență al ${bucuresti ? "municipiului București" : `județului ${judet}`}`
      );
    case "IPJ":
      return bucuresti ? directia("de Poliție a Municipiului București") : inspectoratul(`de Poliție Județean ${judet}`);
    case "IJJ":
      return bucuresti
        ? directia("de Jandarmi a Municipiului București")
        : inspectoratul(`de Jandarmi Județean ${judet}`);
    case "IGSU":
      return inspectoratul("General pentru Situații de Urgență");
    case "IGJR":
      return inspectoratul("General al Jandarmeriei Române");
    case "IGPR":
      return inspectoratul("General al Poliției Române");
    case "MAI":
      return { nume: "Ministerul Afacerilor Interne", genitiv: "Ministerului Afacerilor Interne" };
    default:
      return { nume: `${structuraId} ${judet}`, genitiv: `${structuraId} ${judet}` };
  }
}

export function textNorme(structura: DenumireStructura): string {
  return `Consimt să respect normele privind accesul și conduita pe timpul prezenței la activitățile organizate de ${structura.nume}.`;
}

export function textPrelucrareDate(structura: DenumireStructura): string {
  return (
    "Prelucrarea datelor personale prin acest formular este necesară în vederea îndeplinirii unei obligații legale " +
    "(art.18 din Legea nr. 544/2001). La expirarea acreditării și în lipsa reînnoirii acesteia, datele dvs. de contact " +
    `vor fi eliminate din lista de contacte a ${structura.genitiv}. ` +
    "Acreditarea este valabilă în cursul anului, putând fi reînnoită la începutul anului următor."
  );
}

export const TEXT_FOTOCOPIE = "Formularului de acreditare i se va anexa o fotocopie după legitimația de presă.";

export const TEXT_NOTA_DATE =
  "Notă: Datele solicitate sunt prelucrate cu respectarea prevederilor Regulamentului (UE) 2016/679.";

/** The form accepts a passport or an identity card; older requests may hold another type. */
export function numeTipDocument(tip?: string | null): string {
  const t = String(tip || "").trim();
  if (t === "CI") return "carte de identitate";
  if (t === "Pașaport") return "pașaport";
  return t;
}

/** "DB_ISU" → the structure, or null when there is no such one. */
export function structuraDinCheie(cheie: string) {
  const [judetId = "", structuraId = ""] = cheie.trim().toUpperCase().replace(":", "_").split("_");
  const judet = JUDETE.find((j) => j.id === judetId);
  if (!judet || !(getStructuriForJudet(judetId) as string[]).includes(structuraId)) return null;
  return { key: `${judetId}_${structuraId}`, judetId, structuraId, label: `${structuraId} ${judet.name}` };
}

const CAMPURI_GOALE = {
  mediaAltceva: "",
  institutie: "",
  cui: "",
  institutieAdresa: "",
  institutieEmail: "",
  institutieFix: "",
  institutieFax: "",
  institutieMobil: "",
  website: "",
  numePrenume: "",
  dataNasterii: "",
  locNastere: "",
  cetatenie: "",
  tipDocument: "CI",
  serieNumar: "",
  adresa: "",
  nrLegitimatie: "",
  expirareLegitimatie: "",
  functieAltceva: "",
  email: "",
  fix: "",
  fax: "",
  mobil: "",
  nrFormular: "",
  dataFormular: "",
};

export type CampFormular = keyof typeof CAMPURI_GOALE;

/** The form as filled in: text fields ("" when blank, dates as YYYY-MM-DD) and ticked boxes. */
export type DateFormular = {
  text: Record<CampFormular, string>;
  tipMedia: Record<string, boolean>;
  functii: Record<string, boolean>;
  norme: boolean;
};

export const FORMULAR_GOL: DateFormular = { text: CAMPURI_GOALE, tipMedia: {}, functii: {}, norme: false };

/** Every box of the form with true/false, ignoring anything else. */
export function casete(bifate: any, optiuni: ReadonlyArray<readonly [string, string]>): Record<string, boolean> {
  return Object.fromEntries(optiuni.map(([cheie]) => [cheie, bifate?.[cheie] === true]));
}

/** The filled-in form, as stored in CereriAcreditare. */
export function cerereDinFormular({ text, tipMedia, functii }: DateFormular) {
  const t = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim()])) as DateFormular["text"];
  return {
    media: {
      tip: { ...casete(tipMedia, TIP_MEDIA), altceva: Boolean(t.mediaAltceva) },
      tipAltceva: t.mediaAltceva,
      denumire: t.institutie,
      cui: t.cui,
      adresa: t.institutieAdresa,
      email: t.institutieEmail,
      telefon: { fix: t.institutieFix, fax: t.institutieFax, mobil: t.institutieMobil },
      website: t.website,
    },
    jurnalist: {
      numePrenume: t.numePrenume,
      dataNasterii: t.dataNasterii || null,
      locNastere: t.locNastere,
      cetatenie: t.cetatenie,
      documentIdentitate: { tip: t.serieNumar ? t.tipDocument : "", serieNumar: t.serieNumar },
      adresa: t.adresa,
      legitimatie: { numar: t.nrLegitimatie, dataExpirare: t.expirareLegitimatie || null },
      functie: { ...casete(functii, FUNCTII), altceva: Boolean(t.functieAltceva), altcevaText: t.functieAltceva },
      email: t.email,
      telefon: { fix: t.fix, fax: t.fax, mobil: t.mobil },
    },
    formular: { numar: t.nrFormular, data: t.dataFormular || null },
  };
}

/** The other way around: a stored cerere, of any age, as a filled-in form. */
export function formularDinCerere(cerere: any): DateFormular {
  const m = cerere?.media || {};
  const j = cerere?.jurnalist || {};
  const text = {
    mediaAltceva: m.tipAltceva,
    institutie: m.denumire,
    cui: m.cui,
    institutieAdresa: m.adresa,
    institutieEmail: m.email,
    institutieFix: m.telefon?.fix,
    institutieFax: m.telefon?.fax,
    institutieMobil: m.telefon?.mobil,
    website: m.website,
    numePrenume: j.numePrenume,
    dataNasterii: j.dataNasterii,
    locNastere: j.locNastere,
    cetatenie: j.cetatenie,
    tipDocument: j.documentIdentitate?.tip || CAMPURI_GOALE.tipDocument,
    serieNumar: j.documentIdentitate?.serieNumar,
    adresa: j.adresa,
    nrLegitimatie: j.legitimatie?.numar,
    expirareLegitimatie: j.legitimatie?.dataExpirare,
    functieAltceva: j.functie?.altcevaText,
    email: j.email,
    fix: j.telefon?.fix,
    fax: j.telefon?.fax,
    mobil: j.telefon?.mobil,
    nrFormular: cerere?.formular?.numar,
    dataFormular: cerere?.formular?.data,
  } satisfies Record<CampFormular, unknown>;
  return {
    text: Object.fromEntries(Object.entries(text).map(([k, v]) => [k, String(v ?? "")])) as DateFormular["text"],
    tipMedia: casete(m.tip, TIP_MEDIA),
    functii: casete(j.functie, FUNCTII),
    norme: cerere?.consimtamant?.norme === true,
  };
}
