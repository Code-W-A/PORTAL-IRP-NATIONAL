import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pdf } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import { createElement } from "react";
import sharp from "sharp";
import { AcreditarePdfDoc } from "../../app/(admin-irp)/components/pdf/AcreditarePdf";

const ANTET = [
  "ROMÂNIA",
  "MINISTERUL AFACERILOR INTERNE",
  "DEPARTAMENTUL PENTRU SITUAȚII DE URGENȚĂ",
  "INSPECTORATUL GENERAL PENTRU SITUAȚII DE URGENȚĂ",
  "INSPECTORATUL PENTRU SITUAȚII DE URGENȚĂ",
  "„UNITATE TEST” JUDEȚUL TEST",
];
const SUBSOL = ["Adresă de test nr. 1", "Telefon 0000 000 000", "test@example.invalid", "www.example.invalid"];

// The certificate downloads its fonts from the site, so serve public/ during the tests.
const server = createServer(async (req, res) => {
  try {
    res.end(await readFile(join("public", decodeURIComponent(req.url || ""))));
  } catch {
    res.writeHead(404).end();
  }
});
let assetBaseUrl = "";
let semnatura = "";
before(async () => {
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  assetBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const png = await sharp({ create: { width: 280, height: 140, channels: 3, background: "#315c86" } }).png().toBuffer();
  semnatura = `data:image/png;base64,${png.toString("base64")}`;
});
after(() => server.close());

async function pagini(args: { antet: string[]; functia: string; subsol: string[]; redactie?: string }) {
  const semnatar = { functia: args.functia, grad: "Colonel", nume: "Nume Semnatar" };
  const certificat = createElement(AcreditarePdfDoc, {
    variant: "signed" as const,
    settings: {
      assetBaseUrl,
      headerLines: args.antet,
      unitLabel: "COMPARTIMENT INFORMARE ȘI RELAȚII PUBLICE",
      footerLines: args.subsol,
      logoUrlPublic: `${assetBaseUrl}SIGLE/IGSU.png`,
      acreditareSemnatarStanga: semnatar,
      acreditareSemnatarDreapta: semnatar,
      acreditareSemnatarStangaImg: semnatura,
      acreditareSemnatarDreaptaImg: semnatura,
    },
    data: { numar: "1", dateLabel: "01/01/2027", nume: "Popescu Ana", legit: "A-1", redactie: args.redactie || "Ziarul Test", sex: "F" },
  });
  const blob = await pdf(certificat as Parameters<typeof pdf>[0]).toBlob();
  return (await PDFDocument.load(await blob.arrayBuffer())).getPageCount();
}

test("the signed certificate fits on one page", async () => {
  const functia = "Inspector șef\nal inspectoratului județean";
  for (const antet of [ANTET.slice(1, 4), ANTET.slice(1), ANTET]) {
    for (const subsol of [[], SUBSOL.slice(0, 1), SUBSOL]) {
      assert.equal(await pagini({ antet, functia, subsol }), 1, `${antet.length} letterhead lines, ${subsol.length} footer lines`);
    }
  }
});

test("the signed certificate fits on one page with the longest texts in use", async () => {
  const antet = [...ANTET.slice(0, 4), "INSPECTORATUL PENTRU SITUAȚII DE URGENȚĂ „UNITATE T”", "AL JUDEȚULUI TEST"];
  const functia = "INSPECTOR ȘEF\nal Inspectoratului pentru Situații de Urgență\n„Unitate T” al județului Test";
  const redactie = "Societatea Română de Radiodifuziune, Studioul Teritorial Test, Redacția Știri și Actualitate";
  assert.equal(await pagini({ antet, functia, subsol: SUBSOL.slice(0, 2), redactie }), 1);
});
