"use client";

import { useState } from "react";
import { MAX_LEGITIMATIE_FISIERE } from "@/lib/acreditari";
import { pregatesteImagine, type FisierPregatit } from "@/lib/acreditariFisiere";

/** Photos of the press card, shrunk as soon as they are picked, so sending is quick. */
export function usePozeLegitimatie() {
  const [poze, setPoze] = useState<FisierPregatit[]>([]);
  const [sePregatesc, setSePregatesc] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);

  async function adauga(files: File[]) {
    if (poze.length + files.length > MAX_LEGITIMATIE_FISIERE) {
      setEroare(`Se pot atașa cel mult ${MAX_LEGITIMATIE_FISIERE} imagini.`);
      return;
    }
    setEroare(null);
    setSePregatesc(true);
    for (const file of files) {
      try {
        const poza = await pregatesteImagine(file);
        setPoze((prev) => [...prev, poza]);
      } catch {
        setEroare(`„${file.name}” nu poate fi citit ca imagine. Alege o fotografie JPG sau PNG.`);
      }
    }
    setSePregatesc(false);
  }

  const sterge = (index: number) => setPoze((prev) => prev.filter((_, i) => i !== index));

  return { poze, sePregatesc, eroare, adauga, sterge };
}

export function PozeLegitimatie({
  poze,
  sePregatesc,
  eroare,
  adauga,
  sterge,
  existente = 0,
}: ReturnType<typeof usePozeLegitimatie> & { /** Photos already saved with the cerere. */ existente?: number }) {
  const blocat = sePregatesc || poze.length >= MAX_LEGITIMATIE_FISIERE;
  return (
    <div className="mt-2 space-y-2 font-sans text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label
          className={`rounded-lg border px-3 py-2 font-medium focus-within:ring-2 focus-within:ring-blue-600 ${
            blocat ? "border-gray-200 bg-gray-100 text-gray-500" : "cursor-pointer border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
          }`}
        >
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg"
            disabled={blocat}
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = ""; // so the same file can be picked again
              if (files.length) adauga(files);
            }}
            className="sr-only"
          />
          {sePregatesc ? "Se pregătește fotografia..." : "Alege fotografia legitimației"}
        </label>
        <span className="text-gray-600">JPG sau PNG, cel mult {MAX_LEGITIMATIE_FISIERE} imagini.</span>
      </div>
      {existente > 0 && (
        <p className="text-gray-600">
          Cererea are deja {existente === 1 ? "o fotografie" : `${existente} fotografii`}. Dacă alegi altele, le înlocuiesc.
        </p>
      )}
      {poze.map((poza, i) => (
        <div key={`${poza.name}_${i}`} className="flex items-center gap-3">
          <span className="min-w-0 truncate text-gray-900">
            {poza.name} ({Math.max(1, Math.round(poza.blob.size / 1024))} KB)
          </span>
          <button type="button" onClick={() => sterge(i)} className="shrink-0 text-blue-700 hover:underline">
            Elimină
          </button>
        </div>
      ))}
      {eroare && (
        <p role="alert" className="text-red-700">
          {eroare}
        </p>
      )}
    </div>
  );
}
