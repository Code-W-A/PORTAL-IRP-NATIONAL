import React, { type ReactNode } from "react";
import { Document, Font, Image, Line, Page, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import {
  FUNCTII,
  numeTipDocument,
  TEXT_FOTOCOPIE,
  TEXT_NOTA_DATE,
  textNorme,
  textPrelucrareDate,
  TIP_MEDIA,
  type DateFormular,
  type DenumireStructura,
} from "@/lib/formularAcreditare";

// Sizes and distances (pt) are measured on the official form, ISUDB 2026.
const styles = StyleSheet.create({
  page: { paddingTop: 53, paddingBottom: 59, paddingLeft: 71, paddingRight: 28, fontFamily: "Tinos", fontSize: 11 },
  bold: { fontWeight: "bold" },
  titlu: { fontSize: 16, fontWeight: "bold", textAlign: "center", letterSpacing: 0.2 },
  structura: { fontSize: 14, fontWeight: "bold", textAlign: "center", letterSpacing: 0.2 },
  banda: { marginHorizontal: -1.5, height: 15.5, backgroundColor: "#767171", justifyContent: "center" },
  // Line height 1: a line taller than the band is not drawn at all.
  bandaText: { fontSize: 14, lineHeight: 1, fontWeight: "bold", color: "#ffffff", textAlign: "center", letterSpacing: 0.2 },
  tabel: { marginTop: 6, marginBottom: 6, borderTop: "0.5pt solid black", borderLeft: "0.5pt solid black", borderRight: "0.5pt solid black" },
  rand: { flexDirection: "row", borderBottom: "0.5pt solid black" },
  celula: { flex: 1, borderLeft: "0.5pt solid black", justifyContent: "center" },
  casete: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  notaDeSubsol: { position: "absolute", left: 71, right: 28, bottom: 30 },
});

function registerTinos(assetBaseUrl: string) {
  const src = (stil: string) => new URL(`/fonts/Tinos-${stil}.ttf`, assetBaseUrl).toString();
  Font.register({
    family: "Tinos",
    fonts: [
      { src: src("Regular") },
      { src: src("Bold"), fontWeight: "bold" },
      { src: src("Italic"), fontStyle: "italic" },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
}

const dataRo = (iso: string) => iso.split("-").reverse().join(".");
const linie = (n: number) => "_".repeat(n);

function Caseta({ bifata }: { bifata: boolean }) {
  return (
    <Svg width={11} height={11} viewBox="0 0 11 11">
      <Rect x={0.5} y={0.5} width={10} height={10} stroke="black" strokeWidth={1} fill="none" />
      {bifata && <Line x1={2.5} y1={2.5} x2={8.5} y2={8.5} stroke="black" strokeWidth={1.4} />}
      {bifata && <Line x1={8.5} y1={2.5} x2={2.5} y2={8.5} stroke="black" strokeWidth={1.4} />}
    </Svg>
  );
}

function Casete({
  optiuni,
  bifate,
  spatiere = 0,
}: {
  optiuni: ReadonlyArray<readonly [string, string]>;
  bifate: Record<string, boolean>;
  spatiere?: number;
}) {
  return (
    <View style={[styles.casete, { letterSpacing: spatiere }]}>
      {optiuni.map(([cheie, nume]) => (
        <View key={cheie} style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={[styles.bold, { marginRight: 2.75 }]}>{nume}</Text>
          <Caseta bifata={bifate[cheie] === true} />
          <Text style={[styles.bold, { marginRight: 2.75 }]}>;</Text>
        </View>
      ))}
    </View>
  );
}

function Rand({
  eticheta,
  latime,
  inaltime,
  spatiu,
  children,
}: {
  eticheta: string;
  latime: number;
  inaltime: number;
  /** Left padding of the label and of the value. */
  spatiu: [number, number];
  children: ReactNode;
}) {
  return (
    <View style={[styles.rand, { minHeight: inaltime }]} wrap={false}>
      <View style={{ width: latime, paddingLeft: spatiu[0], justifyContent: "center" }}>
        <Text style={styles.bold}>{eticheta}</Text>
      </View>
      <View style={[styles.celula, { paddingLeft: spatiu[1], paddingRight: 2.7 }]}>
        {typeof children === "string" ? <Text>{children}</Text> : children}
      </View>
    </View>
  );
}

export type CererePdfProps = {
  /** Origin that serves the fonts. */
  assetBaseUrl: string;
  cerereId: string;
  submittedAt?: string;
  structura: DenumireStructura;
  formular: DateFormular;
  /** Image as a data URI. */
  semnatura?: string;
};

/** The official accreditation form, filled in with the data of a cerere; what is missing stays blank. */
export function CerereAcreditarePdfDoc({ assetBaseUrl, cerereId, submittedAt, structura, formular, semnatura }: CererePdfProps) {
  registerTinos(assetBaseUrl);
  const { text: t, tipMedia, functii, norme } = formular;
  const media = { latime: 106, spatiu: [5.5, 5.5] as [number, number] };
  const jurnalist = { latime: 129, spatiu: [0.5, 2.7] as [number, number] };
  const impreuna = (separator: string, ...valori: string[]) => valori.filter(Boolean).join(separator);
  const telefoane = (fix: string, fax: string, mobil: string) =>
    `Fix: ${fix || linie(15)}; Fax: ${fax || linie(15)}; Mobil: ${mobil || linie(17)}`;
  // Long answers take extra lines: the gaps at the bottom give them the room, so the form stays on one page.
  const inghesuit = Object.values(t).some((raspuns) => raspuns.length > 45);

  return (
    <Document
      title={impreuna(" - ", "Formular de acreditare", t.numePrenume)}
      subject={impreuna(", ", `Cerere ${cerereId}`, submittedAt ? `trimisă la ${submittedAt}` : "")}
      language="ro"
    >
      <Page size="A4" style={styles.page}>
        <Text style={styles.titlu}>Formular de acreditare</Text>
        <Text style={styles.titlu}>la</Text>
        <Text style={styles.structura}>{structura.nume}</Text>

        <View style={[styles.banda, { marginTop: 20 }]}>
          <Text style={styles.bandaText}>Date instituție media</Text>
        </View>
        <View style={styles.tabel}>
          <Rand eticheta="Tip media:" inaltime={26} {...media}>
            <Casete optiuni={TIP_MEDIA} bifate={tipMedia} spatiere={0.2} />
            <Text>
              <Text style={styles.bold}>Altceva</Text> (de specificat)<Text style={styles.bold}>:</Text> {t.mediaAltceva}
            </Text>
          </Rand>
          <Rand eticheta={"Denumirea\ninstituției / CUI:"} inaltime={25.5} {...media}>
            {impreuna(" / ", t.institutie, t.cui)}
          </Rand>
          <Rand eticheta="Adresa instituției:" inaltime={23.5} {...media}>
            {t.institutieAdresa}
          </Rand>
          <Rand eticheta="E-mail:" inaltime={23} {...media}>
            {t.institutieEmail}
          </Rand>
          <Rand eticheta="Telefon:" inaltime={23} {...media}>
            {telefoane(t.institutieFix, t.institutieFax, t.institutieMobil)}
          </Rand>
          <Rand eticheta="Website:" inaltime={23.5} {...media}>
            {t.website}
          </Rand>
        </View>

        <View style={styles.banda}>
          <Text style={styles.bandaText}>
            Date personale¹ jurnalist
          </Text>
        </View>
        <View style={styles.tabel}>
          <Rand eticheta="Nume și prenume:" inaltime={23} {...jurnalist}>
            {t.numePrenume}
          </Rand>
          <Rand eticheta="Data și locul nașterii:" inaltime={23.5} {...jurnalist}>
            {impreuna(", ", dataRo(t.dataNasterii), t.locNastere)}
          </Rand>
          <Rand eticheta="Cetățenia" inaltime={23} {...jurnalist}>
            {t.cetatenie}
          </Rand>
          <Rand eticheta="Tip document, serie și număr:" inaltime={30} {...jurnalist}>
            {impreuna(
              " ",
              "(pașaport/carte de identitate):",
              t.serieNumar && impreuna(" ", numeTipDocument(t.tipDocument), t.serieNumar)
            )}
          </Rand>
          <Rand eticheta="Adresa (opțional):" inaltime={23} {...jurnalist}>
            {t.adresa}
          </Rand>
          <Rand eticheta="Nr. legitimație de presă / Data expirării:" inaltime={30} {...jurnalist}>
            {impreuna(" / ", t.nrLegitimatie, dataRo(t.expirareLegitimatie))}
          </Rand>
          <Rand eticheta="Funcția:" inaltime={31.5} {...jurnalist} spatiu={[0.5, 0.5]}>
            <Casete optiuni={FUNCTII} bifate={functii} />
            <Text style={{ marginTop: 0.5 }}>
              <Text style={styles.bold}>Altceva</Text> (de specificat): {t.functieAltceva || linie(44)}
            </Text>
          </Rand>
          <Rand eticheta="E-mail:" inaltime={23.5} {...jurnalist}>
            {t.email}
          </Rand>
          <Rand eticheta="Nr. de telefon:" inaltime={23} {...jurnalist} spatiu={[0.5, 0.5]}>
            {telefoane(t.fix, t.fax, t.mobil)}
          </Rand>
        </View>

        <View wrap={false}>
          <View style={{ position: "absolute", left: 0, top: 0 }}>
            <Caseta bifata={norme} />
          </View>
          <Text style={{ textIndent: 16, textAlign: "justify" }}>{textNorme(structura)}</Text>
        </View>
        {/* With this spacing the lines break where they do on the printed form. */}
        <Text style={{ marginTop: 6, textAlign: "justify", letterSpacing: 0.03 }}>{textPrelucrareDate(structura)}</Text>
        <Text style={{ marginTop: 6 }}>{TEXT_FOTOCOPIE}</Text>

        <View wrap={false}>
          <Text style={[styles.bold, { marginTop: inghesuit ? 8 : 25 }]}>Nr. {t.nrFormular || linie(18)}</Text>
          <Text style={[styles.bold, { marginTop: 6 }]}>Data: {dataRo(t.dataFormular) || linie(16)}</Text>
          <View style={{ marginTop: inghesuit ? 4 : 24, marginLeft: 288, height: 43 }}>
            <Text style={styles.bold}>Semnătura și ștampila</Text>
            {semnatura && <Image src={semnatura} style={{ width: 150, height: 30, objectFit: "contain", objectPosition: "left" }} />}
          </View>
        </View>

        <View style={styles.notaDeSubsol} fixed>
          <View style={{ width: 144, borderTop: "0.75pt solid black", marginBottom: 4 }} />
          <Text style={{ fontSize: 10, fontStyle: "italic" }}>
            ¹ {TEXT_NOTA_DATE}
          </Text>
          <Text style={{ fontSize: 10, textAlign: "center" }} render={({ pageNumber, totalPages }) => `${pageNumber}/${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
