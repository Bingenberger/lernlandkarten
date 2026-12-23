import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leseGrafik } from '../src/szenarien';
import { OBJEKT } from '../src/kern/geometrie';

const namen = readdirSync('muster').filter((n) => n.endsWith('.svg'));
describe.each(namen)('Muster %s', (name) => {
  const svg = readFileSync(`muster/${name}`, 'utf8');
  it('hält die technischen Regeln ein', () => {
    expect(svg).not.toMatch(/<(image|filter|text|style|script|use)\b|href|url\(/);
    expect(svg).not.toMatch(/fill="#|stroke="#/);
    expect(svg.length).toBeLessThan(40_000);
    for (const [, form] of svg.matchAll(/<path([^>]*)>/g)) {
      expect(form).toMatch(/data-rolle="/);
      if (form!.includes('data-rolle="strich"')) expect(form).toContain('fill="none"');
      else expect(form).toMatch(/\sd="[^"]+Z"/);
    }
  });
});
it.each(['haus', 'baum'])('%s passt ins Layout und hat eine Einschätzungsfläche', (name) => {
  const svg = readFileSync(`muster/${name}.svg`, 'utf8');
  const g = leseGrafik(svg);
  expect(g.b / g.h).toBeCloseTo(OBJEKT.b / OBJEKT.h, 2);
  expect(g.textfeld).not.toBeNull();
  expect(svg.match(/einschaetzung"/g)).toHaveLength(1);
});
