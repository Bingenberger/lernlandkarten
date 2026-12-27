export const maskiere = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Rahmen der schlichten Nebenseiten: Lizenzen, Impressum, Datenschutz. `inhalt` ist fertiges HTML. */
export function nebenseite(titel: string, inhalt: string): string {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${maskiere(titel)} – Lernlandkarten</title>
<link rel="icon" href="./symbol.svg" type="image/svg+xml">
<style>
body { max-width: 46rem; margin: 0 auto; padding: 1.5rem; font: 17px/1.5 sans-serif; color: #33272a; background: #e3edf1; overflow-wrap: break-word; }
a { color: inherit; }
h2 { margin-top: 1.8rem; font-size: 1.25rem; }
details { margin: 0.4rem 0; padding: 0.5rem 0.8rem; background: #fff; border-radius: 5px; }
summary { cursor: pointer; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.85rem; }
</style>
</head>
<body>
<p><a href="./">Zurück zu den Lernlandkarten</a></p>
<h1>${maskiere(titel)}</h1>
${inhalt}
</body>
</html>
`;
}
