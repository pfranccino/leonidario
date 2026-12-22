import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderNoteBody } from '../../src/viewer/album/note-html';
import { preparePointsCatalog } from '../../src/viewer/data/points-catalog';
import type { PointsCatalog, RawPointsData } from '../../src/viewer/data/points-model';

const readJson = <Data>(path: string): Data => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Data;

const rawPointsData = readJson<RawPointsData>('../../src/data/leonida.json');
const spanishTexts = readJson<{ idioma: string; huella: string; textos: string[] }>('../../src/data/textos-es.json');

const createEmptyCatalog = (): PointsCatalog => ({
  zones: [],
  groups: [],
  categories: [],
  sources: [],
  zonePolygons: [],
  currentIdByOldId: {},
  points: [],
  places: [],
  pointsById: new Map(),
  pointsByZoneAndCategory: new Map(),
});

describe('translated notes (D-24, stage 3)', () => {
  it('textos-es.json comes from the current leonida.json: after an import, run translate_texts.py es', () => {
    const fingerprint = createHash('sha256').update(rawPointsData.textos.join('\n')).digest('hex').slice(0, 16);
    expect(spanishTexts.idioma).toBe('es');
    expect(spanishTexts.huella).toBe(fingerprint);
    expect(spanishTexts.textos).toHaveLength(rawPointsData.textos.length);
  });

  it('a translated note shows in Spanish and keeps its English original; the rest stay as they came', () => {
    const catalog = preparePointsCatalog(
      { ...rawPointsData, textosTraducidos: spanishTexts.textos },
      createEmptyCatalog(),
      'es',
    );
    const bank = catalog.pointsById.get('bank-013');
    expect(bank?.text).toMatch(/^Banco grande con billetes marcados.*Seguridad: Media/);
    expect(bank?.originalText).toMatch(/^Large bank with marked bills.*Security: Medium/);
    const untranslated = catalog.points.find((point) => point.text && !point.originalText);
    expect(untranslated?.text).toBe(
      rawPointsData.textos[rawPointsData.puntos.find((row) => row[0] === untranslated?.id)?.[8] ?? -1],
    );
  });

  it('without the translations, or with ones of another length, every note is the original', () => {
    const catalog = preparePointsCatalog(
      { ...rawPointsData, textosTraducidos: spanishTexts.textos.slice(1) },
      createEmptyCatalog(),
      'es',
    );
    expect(catalog.points.every((point) => point.originalText === null)).toBe(true);
  });
});

describe('note on the card', () => {
  it('puts the description in a paragraph and each field on its own line', () => {
    expect(renderNoteBody('Large bank.; Security: High; Take value: $15,000 - $45,000')).toBe(
      '<p>Large bank.</p><ul class="ficha-nota-datos"><li><strong>Security:</strong> High</li>' +
        '<li><strong>Take value:</strong> $15,000 - $45,000</li></ul>',
    );
  });

  it('keeps a semicolon inside a sentence, and a single sentence with a colon, as text', () => {
    expect(renderNoteBody('A random encounter in the house; the car is in the garage.')).toBe(
      '<p>A random encounter in the house; the car is in the garage.</p>',
    );
    expect(renderNoteBody('Challenge: Land a front flip.')).toBe('<p>Challenge: Land a front flip.</p>');
  });

  it('escapes what the sources write', () => {
    expect(renderNoteBody('<b>bold</b>')).toBe('<p>&lt;b&gt;bold&lt;/b&gt;</p>');
  });
});
