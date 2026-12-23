import { strToU8, zipSync } from 'fflate';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Baut eine kleine, gültige .xlsx-Datei. */
export function baueXlsx(blaetter: { name: string; zeilen: (string | null)[][]; breiten?: number[] }[]): Uint8Array {
  const kopf = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const haupt = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const paket = 'http://schemas.openxmlformats.org/package/2006';
  const dateien: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `${kopf}<Types xmlns="${paket}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${blaetter
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join('')}</Types>`,
    ),
    '_rels/.rels': strToU8(`${kopf}<Relationships xmlns="${paket}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(
      `${kopf}<workbook xmlns="${haupt}" xmlns:r="${rel}"><sheets>${blaetter.map((b, i) => `<sheet name="${esc(b.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `${kopf}<Relationships xmlns="${paket}/relationships">${blaetter
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join('')}<Relationship Id="rId${blaetter.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(
      `${kopf}<styleSheet xmlns="${haupt}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
    ),
  };
  blaetter.forEach((b, i) => {
    const cols = b.breiten ? `<cols>${b.breiten.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const rows = b.zeilen
      .map((z, r) => `<row r="${r + 1}">${z.map((w, c) => (w === null ? '' : `<c r="${'ABCDEF'[c]}${r + 1}" t="inlineStr"${r === 0 ? ' s="1"' : ''}><is><t>${esc(w)}</t></is></c>`)).join('')}</row>`)
      .join('');
    dateien[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`${kopf}<worksheet xmlns="${haupt}">${cols}<sheetData>${rows}</sheetData></worksheet>`);
  });
  return zipSync(dateien);
}
