import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { previewIngestion } from '../src/services/docxIngestion';

// Regression coverage for a real incident: a root pnpm.override pinned
// @xmldom/xmldom to an unbounded ">=0.8.15" range, which silently resolved to
// 0.9.x. mammoth's bundled XML layer calls `domParser.parseFromString(string)`
// with no mimeType argument — 0.8.x tolerated that, 0.9.x throws
// "DOMParser.parseFromString: the provided mimeType "undefined" is not
// valid." parseSummary() (called directly, outside any try/catch, as the
// very first mammoth call in previewIngestion) then threw uncaught, and the
// route handler surfaced it as a 400 to every ingest upload.
//
// The suite's other docx-ingestion tests mock `docxIngestion.js` entirely
// (see ingest-routes.test.ts), so they never actually invoke mammoth/xmldom.
// This test builds a real minimal .docx (as a zip of the actual OOXML parts
// mammoth parses) and runs it through the real parser, so a future
// xmldom/mammoth version bump that reintroduces this incompatibility fails
// here instead of only in production.

function buildMinimalDocx(text: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('previewIngestion (real mammoth/xmldom parsing, not mocked)', () => {
  it('parses a Summary.docx and an article .docx without throwing', async () => {
    const summaryDocx = await buildMinimalDocx('1. Budget Announcement | Asha Kulkarni | The council approved the new budget.');
    const articleDocx = await buildMinimalDocx('This is the full article body text used to compute a word count.');

    const outerZip = new JSZip();
    outerZip.file('Summary.docx', summaryDocx);
    outerZip.file('1-Budget Announcement_Asha.docx', articleDocx);
    const zipBuffer = await outerZip.generateAsync({ type: 'nodebuffer' });

    const preview = await previewIngestion(zipBuffer);

    expect(preview.warnings).toEqual([]);
    expect(preview.totalArticles).toBe(1);
    expect(preview.articles).toHaveLength(1);
    expect(preview.articles[0]).toMatchObject({ number: 1, title: 'Budget Announcement', authorName: 'Asha Kulkarni' });
    expect(preview.articles[0].wordCount).toBeGreaterThan(0);
  });
});
