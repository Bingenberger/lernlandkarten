import { saubererName } from './druck';

export const maskiere = (text: string) => text.replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');

export const digitalname = (titel: string, art: 'html' | 'scorm') => `${saubererName(titel)} (${art === 'html' ? 'digital).html' : 'SCORM).zip'}`;

/** Beschreibt der Lernplattform das Paket. Die Kennung bleibt gleich, damit ein neu hochgeladenes Paket die alten Stände behält. */
export function manifest(titel: string, id: string): string {
  const kennung = `LERNLANDKARTE-${id.replace(/[^A-Za-z0-9-]/g, '')}`;
  const t = maskiere(titel);
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="${kennung}" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="${kennung}-ORG">
    <organization identifier="${kennung}-ORG">
      <title>${t}</title>
      <item identifier="${kennung}-ITEM" identifierref="${kennung}-RES" isvisible="true">
        <title>${t}</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="${kennung}-RES" type="webcontent" adlcp:scormtype="sco" href="index.html">
      <file href="index.html"/>
    </resource>
  </resources>
</manifest>
`;
}

export interface Seite {
  titel: string;
  /** Kennung der Karte, trennt die Stände verschiedener Karten im selben Browser */
  id: string;
  scorm: boolean;
  hintergrund: string;
  /** Namen der eingebetteten Schriften */
  schriften: string[];
  svg: string;
  stil: string;
  skript: string;
}
/** Eine vollständige Seite in einer Datei. Die Sicherheitsregel verbietet jede Verbindung nach außen. */
export function kinderseite(s: Seite): string {
  if (/<\/(script|style)/i.test(s.skript + s.stil)) throw new Error('Skript oder Stil würde die Seite vorzeitig beenden.');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${maskiere(s.titel)}</title>
<!-- Eingebettete Schriften: ${s.schriften.join(', ')}, SIL Open Font License 1.1 -->
<style>html,body{height:100%;margin:0;background:${s.hintergrund}}${s.stil}</style>
</head>
<body>
<main class="kinderansicht" data-karte="${maskiere(s.id)}" data-scorm="${s.scorm ? 'ja' : 'nein'}">${s.svg}</main>
<script>${s.skript}</script>
</body>
</html>
`;
}
