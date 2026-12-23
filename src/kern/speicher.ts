import { leseDatei, type Leseergebnis } from './datei';
import { anzahlKompetenzen, type Karte } from './modell';

const VORSILBE = 'lernlandkarte:';

export interface Listeneintrag {
  id: string;
  titel: string;
  fach: string;
  klasse: string;
  kompetenzen: number;
  geaendert: number;
  lesbar: boolean;
}

/** Jede Karte liegt unter einem eigenen Schlüssel: Ein kaputter Eintrag gefährdet die anderen nicht. */
export class Kartenspeicher {
  constructor(private storage: Storage | null) {}

  liste(): Listeneintrag[] {
    if (!this.storage) return [];
    const schluessel = Array.from({ length: this.storage.length }, (_, i) => this.storage!.key(i)).filter((k): k is string => !!k?.startsWith(VORSILBE));
    return schluessel
      .map((k): Listeneintrag => {
        const id = k.slice(VORSILBE.length);
        const r = this.lade(id);
        if (!r.ok) return { id, titel: 'Nicht lesbare Karte', fach: '', klasse: '', kompetenzen: 0, geaendert: 0, lesbar: false };
        return { id, ...r.karte.meta, kompetenzen: anzahlKompetenzen(r.karte.bereiche), geaendert: this.eintrag(id)?.geaendert ?? 0, lesbar: true };
      })
      .sort((a, b) => b.geaendert - a.geaendert);
  }

  private eintrag(id: string): { geaendert: number; karte: unknown } | null {
    try {
      const e = JSON.parse(this.storage?.getItem(VORSILBE + id) ?? 'null');
      return e && typeof e === 'object' ? { geaendert: Number(e.geaendert) || 0, karte: e.karte } : null;
    } catch {
      return null;
    }
  }

  lade(id: string): Leseergebnis {
    return leseDatei(JSON.stringify(this.eintrag(id)?.karte ?? null));
  }

  /** false, wenn der Browser das Speichern verweigert. Der letzte gespeicherte Stand bleibt dann erhalten. */
  speichere(id: string, karte: Karte, geaendert = Date.now()): boolean {
    if (!this.storage) return false;
    try {
      this.storage.setItem(VORSILBE + id, JSON.stringify({ geaendert, karte }));
      return true;
    } catch {
      return false;
    }
  }

  loesche(id: string) {
    this.storage?.removeItem(VORSILBE + id);
  }

  /** Setzt einen gelöschten Eintrag unverändert zurück. */
  stelleWiederHer(id: string, roh: string) {
    this.storage?.setItem(VORSILBE + id, roh);
  }

  rohdaten(id: string): string {
    return this.storage?.getItem(VORSILBE + id) ?? '';
  }
}
