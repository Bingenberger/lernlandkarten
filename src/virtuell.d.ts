/** src/kinder/start.ts samt allem, was es braucht, als ein Skript (vite.config.ts) */
declare module 'virtual:kinderskript' {
  const skript: string;
  export default skript;
}
declare module 'hyphen/de-1996' {
  const trennung: { hyphenateSync(text: string, wahl?: { hyphenChar?: string }): string };
  export default trennung;
}
