/** Rückgängig und Wiederholen über vollständige Stände einer Karte. */
export class Verlauf {
  private staende: string[];
  private stelle = 0;
  constructor(anfang: string, private laenge = 100) {
    this.staende = [anfang];
  }
  get kannZurueck() {
    return this.stelle > 0;
  }
  get kannVor() {
    return this.stelle < this.staende.length - 1;
  }
  merke(stand: string) {
    if (stand === this.staende[this.stelle]) return;
    this.staende = [...this.staende.slice(0, this.stelle + 1), stand].slice(-this.laenge);
    this.stelle = this.staende.length - 1;
  }
  zurueck(): string | null {
    return this.kannZurueck ? this.staende[--this.stelle]! : null;
  }
  vor(): string | null {
    return this.kannVor ? this.staende[++this.stelle]! : null;
  }
}
