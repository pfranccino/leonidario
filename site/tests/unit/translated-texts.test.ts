import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderNoteBody } from '../../src/viewer/album/note-html';
import {
  createEmptyCatalog,
  noteOf,
  preparePointsCatalog,
  setTranslatedTexts,
} from '../../src/viewer/data/points-catalog';
import type { RawPointsData } from '../../src/viewer/data/points-model';

const readJson = <Data>(path: string): Data => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Data;

const rawPointsData = readJson<RawPointsData>('../../src/data/leonida.json');
const spanishTexts = readJson<{ idioma: string; huella: string; textos: string[] }>('../../src/data/textos-es.json');

describe('translated notes (D-24, stage 3)', () => {
  it('textos-es.json comes from the current leonida.json: after an import, run translate_texts.py es', () => {
    const fingerprint = createHash('sha256').update(rawPointsData.textos.join('\n')).digest('hex').slice(0, 16);
    expect(spanishTexts.idioma).toBe('es');
    expect(spanishTexts.huella).toBe(fingerprint);
    expect(spanishTexts.textos).toHaveLength(rawPointsData.textos.length);
  });

  it('a translated note shows in Spanish and keeps its English original; the rest stay as they came', () => {
    const catalog = preparePointsCatalog(rawPointsData, createEmptyCatalog(), 'es');
    expect(setTranslatedTexts(spanishTexts.textos, catalog)).toBe(true);
    const noteOfPoint = (id: string) => {
      const point = catalog.pointsById.get(id);
      return point && noteOf(point, catalog);
    };
    const bank = noteOfPoint('bank-013');
    expect(bank?.text).toMatch(/^Banco grande con billetes marcados.*Seguridad: Media/);
    expect(bank?.originalText).toMatch(/^Large bank with marked bills.*Security: Medium/);
    const untranslatedIndex = spanishTexts.textos.indexOf('');
    const untranslated = catalog.points.find((point) => point.textIndex === untranslatedIndex);
    if (untranslated) {
      expect(noteOf(untranslated, catalog)).toEqual({
        text: rawPointsData.textos[untranslatedIndex],
        originalText: null,
      });
    }
  });

  it('without the translations, or with ones of another length, every note is the original', () => {
    const catalog = preparePointsCatalog(rawPointsData, createEmptyCatalog(), 'es');
    expect(catalog.points.every((point) => !noteOf(point, catalog)?.originalText)).toBe(true);
    expect(setTranslatedTexts(spanishTexts.textos.slice(1), catalog)).toBe(false);
    expect(catalog.points.every((point) => !noteOf(point, catalog)?.originalText)).toBe(true);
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
