import { Bytes, collection, doc, getDoc, serverTimestamp, type Firestore, type WriteBatch } from "firebase/firestore";
import {
  cereriFisierPath,
  MAX_FISIER_BYTES,
  MAX_LEGITIMATIE_FISIERE,
  type CerereAttachmentFile,
} from "@/lib/acreditari";

/**
 * Files of a cerere (press card photos, signature) are kept next to it in Firestore, one document per
 * file. Firebase Storage is not enabled for the project, so uploads there failed.
 */

export type FisierPregatit = { blob: Blob; name: string };

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** Shrinks a photo to a JPEG that fits in one Firestore document, keeping it as sharp as the limit allows. */
export async function pregatesteImagine(file: File): Promise<FisierPregatit> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const name = `${file.name.replace(/\.[^.]*$/, "") || "legitimatie"}.jpg`;
    for (const maxSide of [2200, 1800, 1400, 1000]) {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await canvasToJpeg(canvas, 0.85);
      if (blob && blob.size <= MAX_FISIER_BYTES) return { blob, name };
    }
    throw new Error("imagine_prea_mare");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Adds the card photos to the batch that saves the cerere, so both are stored or neither. */
export async function adaugaLegitimatii(
  batch: WriteBatch,
  db: Firestore,
  cerereId: string,
  fisiere: FisierPregatit[]
): Promise<CerereAttachmentFile[]> {
  const out: CerereAttachmentFile[] = [];
  for (let i = 0; i < MAX_LEGITIMATIE_FISIERE; i++) {
    const path = cereriFisierPath(cerereId, `legitimatie_${i + 1}`);
    const f = fisiere[i];
    if (!f) {
      batch.delete(doc(db, path));
      continue;
    }
    const meta = { name: f.name, contentType: f.blob.type, size: f.blob.size };
    batch.set(doc(db, path), {
      ...meta,
      data: Bytes.fromUint8Array(new Uint8Array(await f.blob.arrayBuffer())),
      createdAt: serverTimestamp(),
    });
    out.push({ path, ...meta });
  }
  return out;
}

export async function citesteFisierCerere(db: Firestore, path: string): Promise<Blob> {
  const d = (await getDoc(doc(db, path))).data();
  if (!(d?.data instanceof Bytes)) throw new Error("fisier_lipsa");
  return new Blob([new Uint8Array(d.data.toUint8Array())], { type: String(d.contentType || "image/jpeg") });
}

/** Id for a new cerere, chosen before sending so that a retry cannot create a second one. */
export function newCerereId(db: Firestore): string {
  return doc(collection(db, "CereriAcreditare")).id;
}
