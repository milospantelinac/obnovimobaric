import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { writeXlsx } from '../../src/requirements/xlsx.js';

/** Reads the archive the way Excel does: from the directory at its end. */
function unzip(file: Buffer): Record<string, string> {
  const end = file.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  const files: Record<string, string> = {};
  let entry = file.readUInt32LE(end + 16);
  for (let index = 0; index < file.readUInt16LE(end + 10); index += 1) {
    const size = file.readUInt32LE(entry + 24);
    const nameLength = file.readUInt16LE(entry + 28);
    const local = file.readUInt32LE(entry + 42);
    const name = file.toString('utf8', entry + 46, entry + 46 + nameLength);
    expect(file.toString('latin1', local, local + 4)).toBe('PK\x03\x04');
    const start = local + 30 + file.readUInt16LE(local + 26);
    const data = file.subarray(start, start + size);
    expect(crc32(data)).toBe(file.readUInt32LE(entry + 16));
    files[name] = data.toString('utf8');
    entry += 46 + nameLength;
  }
  expect(entry).toBe(end);
  return files;
}

describe('the Excel file', () => {
  it('keeps texts as texts and numbers as numbers', () => {
    const files = unzip(
      writeXlsx([
        {
          name: 'Materijal & rad',
          widths: [10, 10, 10],
          rows: [
            ['Šta', 'Koliko', 'Opis'],
            ['=HYPERLINK("http://x")', 2.5, null],
            ['Čaša <šira>\u0007', 0, 'dva\nreda'],
          ],
        },
      ]),
    );
    expect(files['xl/workbook.xml']).toContain('name="Materijal &amp; rad"');
    const sheet = files['xl/worksheets/sheet1.xml'];
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;');
    expect(sheet).not.toContain('<f>');
    expect(sheet).toContain('<c r="B2" s="2"><v>2.5</v></c>');
    expect(sheet).toContain('<c r="B3" s="2"><v>0</v></c>');
    expect(sheet).toContain('Čaša &lt;šira&gt;</t>');
    expect(sheet).toContain('<autoFilter ref="A1:C3"/>');
  });
});
