import type { Stand } from './stand';
import { kodiere } from './stand';

/** Wo der Stand liegt: im Browser oder auf der Lernplattform */
export interface Ablage {
  lade(): string | null;
  /** false, wenn der Stand nicht gespeichert werden konnte */
  sichere(stand: Stand, fertig: boolean): boolean;
  /** Schickt Aufgeschobenes ab, zum Beispiel wenn die App gewechselt wird */
  spuele(): boolean;
  schliesse(): void;
}
/** Die Schnittstelle, die SCORM 1.2 vorschreibt. Alle Werte sind Zeichenketten. */
export interface ScormApi {
  LMSInitialize(leer: ''): unknown;
  LMSGetValue(name: string): unknown;
  LMSSetValue(name: string, wert: string): unknown;
  LMSCommit(leer: ''): unknown;
  LMSFinish(leer: ''): unknown;
}

export function browserablage(schluessel: string, holeSpeicher: () => Storage): Ablage {
  return {
    lade() {
      try {
        return holeSpeicher().getItem(schluessel);
      } catch {
        return null;
      }
    },
    sichere(stand) {
      try {
        holeSpeicher().setItem(schluessel, kodiere(stand));
        return true;
      } catch {
        return false;
      }
    },
    spuele: () => true,
    schliesse() {},
  };
}

/** Sucht die Plattform in den umgebenden Fenstern, danach im öffnenden Fenster. */
export function findeApi(start: Window): ScormApi | null {
  const hinauf = (fenster: Window | null): ScormApi | null => {
    for (let i = 0; fenster && i < 12; i++) {
      try {
        const api = (fenster as unknown as { API?: ScormApi }).API;
        if (api) return api;
      } catch {
        // Fenster einer fremden Adresse: weiter nach oben
      }
      if (fenster.parent === fenster) break;
      fenster = fenster.parent;
    }
    return null;
  };
  let oeffner: Window | null = null;
  try {
    oeffner = (start.top as Window | null)?.opener ?? start.opener;
  } catch {
    oeffner = start.opener;
  }
  return hinauf(start) ?? hinauf(oeffner);
}

const gut = (antwort: unknown) => String(antwort) === 'true';

/** null, wenn die Plattform die Verbindung ablehnt */
export function scormablage(api: ScormApi, spaeter: (tu: () => void) => void, melde: (gespeichert: boolean) => void): Ablage | null {
  let gesetzt = true;
  let offen = false;
  let beendet = false;
  const setze = (name: string, wert: string) => {
    if (!gut(api.LMSSetValue(name, wert))) gesetzt = false;
  };
  const spuele = () => {
    if (!offen || beendet) return true;
    offen = false;
    try {
      return gut(api.LMSCommit('')) && gesetzt;
    } catch {
      return false;
    }
  };
  let geladen: string;
  try {
    if (!gut(api.LMSInitialize(''))) return null;
    geladen = String(api.LMSGetValue('cmi.suspend_data') ?? '');
    const status = String(api.LMSGetValue('cmi.core.lesson_status') ?? '');
    if (status === '' || status === 'not attempted' || status === 'unknown') setze('cmi.core.lesson_status', 'incomplete');
    // Damit die Plattform beim nächsten Öffnen denselben Versuch fortsetzt
    api.LMSSetValue('cmi.core.exit', 'suspend');
    offen = true;
  } catch {
    return null;
  }
  return {
    lade: () => geladen,
    sichere(stand, fertig) {
      gesetzt = true;
      try {
        setze('cmi.suspend_data', kodiere(stand));
        setze('cmi.core.lesson_status', fertig ? 'completed' : 'incomplete');
      } catch {
        gesetzt = false;
      }
      offen = true;
      // Das Abschicken hält manche Plattformen kurz an, deshalb erst nach dem letzten schnellen Tippen
      spaeter(() => melde(spuele()));
      return gesetzt;
    },
    spuele,
    schliesse() {
      if (beendet) return;
      spuele();
      beendet = true;
      try {
        api.LMSFinish('');
      } catch {
        // Die Seite wird ohnehin geschlossen
      }
    },
  };
}
