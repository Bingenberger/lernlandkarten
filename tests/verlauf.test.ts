import { expect, it } from 'vitest';
import { Verlauf } from '../src/kern/verlauf';

it('geht zurück und wieder vor', () => {
  const v = new Verlauf('a');
  v.merke('b');
  v.merke('b');
  v.merke('c');
  expect([v.zurueck(), v.zurueck(), v.zurueck()]).toEqual(['b', 'a', null]);
  expect([v.vor(), v.vor(), v.vor()]).toEqual(['b', 'c', null]);
});
it('verwirft das Wiederholen nach einer neuen Änderung', () => {
  const v = new Verlauf('a');
  v.merke('b');
  v.zurueck();
  v.merke('c');
  expect(v.kannVor).toBe(false);
  expect(v.zurueck()).toBe('a');
});
it('begrenzt die Länge', () => {
  const v = new Verlauf('0', 5);
  for (let i = 1; i < 20; i++) v.merke(String(i));
  let n = 0;
  while (v.zurueck() !== null) n++;
  expect(n).toBe(4);
});
