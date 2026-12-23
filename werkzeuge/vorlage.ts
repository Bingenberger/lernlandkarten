// Erzeugt die leere Excel-Vorlage: node werkzeuge/vorlage.ts
import { writeFileSync } from 'node:fs';
import { baueXlsx } from '../tests/xlsx.ts';

writeFileSync(
  new URL('../public/vorlage-kompetenzen.xlsx', import.meta.url),
  baueXlsx([{ name: 'Kompetenzen', zeilen: [['Bereich', 'Kompetenz']], breiten: [28, 70] }]),
);
