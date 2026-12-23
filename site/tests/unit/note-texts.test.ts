import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderNoteBody } from '../../src/viewer/album/note-html';
import {
  createEmptyCatalog,
  hasNoteTexts,
  noteOf,
  preparePointsCatalog,
  setNoteTexts,
} from '../../src/viewer/data/points-catalog';
import type { PointsCatalog, RawPointsData } from '../../src/viewer/data/points-model';

const readJson = <Data>(path: string): Data => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Data;

const rawPointsData = readJson<RawPointsData>('../../src/data/leonida.json');
const englishTexts = readJson<{ idioma: string; textos: string[] }>('../../src/data/textos-en.json');
const spanishTexts = readJson<{ idioma: string; huella: string; textos: string[] }>('../../src/data/textos-es.json');

const prepareCatalog = (locale: 'es' | 'en') => preparePointsCatalog(rawPointsData, createEmptyCatalog(), locale);

function noteOfPoint(id: string, catalog: PointsCatalog) {
  const point = catalog.pointsById.get(id);
  if (!point) throw new Error(`${id} is not in the data`);
  return noteOf(point, catalog);
}

describe('note files (D-24, stage 3)', () => {
  it('both come from the import of the current leonida.json: after importing, run translate_texts.py es', () => {
    const fingerprint = createHash('sha256').update(englishTexts.textos.join('\n')).digest('hex').slice(0, 16);
    expect(englishTexts.idioma).toBe('en');
    expect(rawPointsData.huellaTextos).toBe(fingerprint);
    expect(spanishTexts.idioma).toBe('es');
    expect(spanishTexts.huella).toBe(fingerprint);
    expect(spanishTexts.textos).toHaveLength(englishTexts.textos.length);
  });

  it('the points reference every note and none outside the file', () => {
    expect(prepareCatalog('en').noteCount).toBe(englishTexts.textos.length);
  });
});

describe('note of a point', () => {
  it('has no text until a file arrives', () => {
    expect(noteOfPoint('bank-013', prepareCatalog('es'))).toBeNull();
  });

  it('shows in Spanish as soon as the translation arrives, and gets its original with the English file', () => {
    const catalog = prepareCatalog('es');
    expect(setNoteTexts('es', spanishTexts.textos, catalog)).toBe(true);
    const translated = noteOfPoint('bank-013', catalog);
    expect(translated?.text).toMatch(/^Banco grande con billetes marcados.*Seguridad: Media/);
    expect(translated).toMatchObject({ isTranslation: true, originalText: null });
    setNoteTexts('en', englishTexts.textos, catalog);
    expect(noteOfPoint('bank-013', catalog)?.originalText).toMatch(/^Large bank with marked bills.*Security: Medium/);
  });

  it('without a translation, it is the original', () => {
    const catalog = prepareCatalog('es');
    setNoteTexts('en', englishTexts.textos, catalog);
    setNoteTexts(
      'es',
      englishTexts.textos.map(() => ''),
      catalog,
    );
    const note = noteOfPoint('bank-013', catalog);
    expect(note?.text).toMatch(/^Large bank with marked bills/);
    expect(note).toMatchObject({ isTranslation: false, originalText: null });
  });

  it('on an English page it is the original and not a translation', () => {
    const catalog = prepareCatalog('en');
    setNoteTexts('en', englishTexts.textos, catalog);
    expect(noteOfPoint('bank-013', catalog)).toMatchObject({ isTranslation: false, originalText: null });
  });

  it('a file of another length does not match the points and is not used', () => {
    const catalog = prepareCatalog('es');
    expect(setNoteTexts('es', spanishTexts.textos.slice(1), catalog)).toBe(false);
    expect(hasNoteTexts('es', catalog)).toBe(false);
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
