// A point's note on its card. The sources join a description and fixed fields with "; " ("Bank with marked bills.;
// Security: High; Take value: $15,000"): the description goes in a paragraph and each field on its own line.
import { escapeHtml } from '../core/html';

const SEGMENT_SEPARATOR = '; ';
// A field is a short label and its value. A semicolon inside a sentence ("in the house; the car is in the garage")
// has no label: that text stays in its paragraph.
const FIELD_PATTERN = /^([^:;.]{1,30}): (.+)$/s;

type NoteBlock = { kind: 'paragraph'; text: string } | { kind: 'fields'; fields: [string, string][] };

/** The note's HTML, in the order it was written. A note of a single segment is always a paragraph. */
export function renderNoteBody(note: string): string {
  const segments = note.split(SEGMENT_SEPARATOR);
  const blocks: NoteBlock[] = [];
  for (const segment of segments) {
    const [, label, value] = (segments.length > 1 && FIELD_PATTERN.exec(segment)) || [];
    const lastBlock = blocks.at(-1);
    if (label && value) {
      if (lastBlock?.kind === 'fields') lastBlock.fields.push([label, value]);
      else blocks.push({ kind: 'fields', fields: [[label, value]] });
    } else if (lastBlock?.kind === 'paragraph') {
      lastBlock.text += SEGMENT_SEPARATOR + segment;
    } else {
      blocks.push({ kind: 'paragraph', text: segment });
    }
  }
  return blocks
    .map((block) =>
      block.kind === 'paragraph'
        ? `<p>${escapeHtml(block.text)}</p>`
        : `<ul class="ficha-nota-datos">${block.fields
            .map(([label, value]) => `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`)
            .join('')}</ul>`,
    )
    .join('');
}
