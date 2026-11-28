import { fakePdf, jpgBuffer, pdfBuffer, pngBuffer, webpBuffer } from '../../../test/utils/fixtures.js';
import { detectFileKind } from './file-type.js';

describe('detectFileKind', () => {
  it('nhận diện PDF', () => expect(detectFileKind(pdfBuffer())).toBe('pdf'));
  it('nhận diện PNG', () => expect(detectFileKind(pngBuffer())).toBe('png'));
  it('nhận diện JPG', () => expect(detectFileKind(jpgBuffer())).toBe('jpg'));
  it('nhận diện WebP', () => expect(detectFileKind(webpBuffer())).toBe('webp'));
  it('file text đổi đuôi .pdf → null', () => expect(detectFileKind(fakePdf())).toBeNull());
  it('buffer rỗng → null', () => expect(detectFileKind(Buffer.alloc(0))).toBeNull());
});
