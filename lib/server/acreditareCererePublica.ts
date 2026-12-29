import { MAX_FISIER_BYTES, MAX_LEGITIMATIE_FISIERE } from "@/lib/acreditari";
import {
  cerereDinFormular,
  formularDinCerere,
  structuraDinCheie,
  type CampFormular,
} from "@/lib/formularAcreditare";

/** Message meant for the person filling in the public form. */
export class CerereInvalida extends Error {}

const MAX_TEXT = 300;
const MAX_STRUCTURI = 10;

function curata(value: unknown): string {
  // Control characters have no place in a one-line field and could break the emails sent later.
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, MAX_TEXT);
}

/** Keeps only the fields of the official form, trimmed and limited in length. */
export function parseCererePublica(raw: string) {
  let d: any;
  try {
    d = JSON.parse(raw);
  } catch {
    d = null;
  }
  if (!d || typeof d !== "object") throw new CerereInvalida("Formularul nu a ajuns complet. Încearcă din nou.");

  const id = String(d.id || "");
  if (!/^[A-Za-z0-9]{20}$/.test(id)) throw new CerereInvalida("Formularul nu a ajuns complet. Reîncarcă pagina.");

  const structuri = new Map<string, NonNullable<ReturnType<typeof structuraDinCheie>>>();
  for (const cheie of Array.isArray(d.structuraKeys) ? d.structuraKeys : []) {
    const s = structuraDinCheie(String(cheie));
    if (!s) throw new CerereInvalida("Structura selectată nu există.");
    structuri.set(s.key, s);
    if (structuri.size > MAX_STRUCTURI) throw new CerereInvalida(`Se pot selecta cel mult ${MAX_STRUCTURI} structuri.`);
  }
  if (!structuri.size) throw new CerereInvalida("Selectează structura la care ceri acreditarea.");

  const f = formularDinCerere(d);
  for (const camp of Object.keys(f.text) as CampFormular[]) f.text[camp] = curata(f.text[camp]);
  for (const camp of ["dataNasterii", "expirareLegitimatie", "dataFormular"] as const) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.text[camp])) f.text[camp] = "";
  }
  for (const [adresa, eticheta] of [
    [f.text.institutieEmail, "a instituției"],
    [f.text.email, "a jurnalistului"],
  ]) {
    if (adresa && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(adresa)) {
      throw new CerereInvalida(`Adresa de e-mail ${eticheta} nu este corectă.`);
    }
  }
  if (!f.text.institutie || !f.text.numePrenume || !f.text.nrLegitimatie) {
    throw new CerereInvalida("Completează denumirea instituției, numele și numărul legitimației de presă.");
  }
  if (d.norme !== true || d.gdpr !== true) {
    throw new CerereInvalida("Bifează acordul privind normele de acces și nota de informare.");
  }

  return { id, structuri: [...structuri.values()], ...cerereDinFormular(f) };
}

export type FisierPrimit = { name: string; contentType: string; size: number; data: Buffer };

async function imagine(value: FormDataEntryValue | null, mesajLipsa: string): Promise<FisierPrimit> {
  if (!value || typeof value === "string" || !value.size) throw new CerereInvalida(mesajLipsa);
  if (value.size > MAX_FISIER_BYTES) throw new CerereInvalida("Imaginea este prea mare.");
  const data = Buffer.from(await value.arrayBuffer());
  // Decided by content, not by the name or type sent along.
  const contentType =
    data.subarray(0, 3).toString("hex") === "ffd8ff"
      ? "image/jpeg"
      : data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ? "image/png"
        : "";
  if (!contentType) throw new CerereInvalida("Se acceptă doar imagini JPG sau PNG.");
  return { name: curata(value.name), contentType, size: data.length, data };
}

export async function parseFisiereCererePublica(form: FormData) {
  const poze = form.getAll("legitimatie");
  if (poze.length > MAX_LEGITIMATIE_FISIERE) {
    throw new CerereInvalida(`Se pot atașa cel mult ${MAX_LEGITIMATIE_FISIERE} imagini ale legitimației.`);
  }
  const legitimatii = [];
  for (const p of poze.length ? poze : [null]) {
    legitimatii.push(await imagine(p, "Atașează fotocopia legitimației de presă."));
  }
  return { legitimatii, semnatura: await imagine(form.get("semnatura"), "Semnează formularul.") };
}
