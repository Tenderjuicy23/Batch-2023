import { describe, it, expect } from 'vitest';
import {
  validateImageFile,
  parseEventDateMetadata,
  formatFileSize,
  sanitizeFilename,
} from '../../src/utils/imageUtils';
import { INITIAL_ALBUMS, JOURNEY_CHAPTERS, UPLOAD_CONFIG } from '../../src/config/constants';

describe('Image & Archive Utilities', () => {
  it('accepts valid JPEG, PNG, WebP, and GIF images within size limit', () => {
    const validFile = { name: 'grad.jpg', type: 'image/jpeg', size: 2 * 1024 * 1024 };
    expect(validateImageFile(validFile)).toEqual({ valid: true, error: null });
  });

  it('rejects unsupported MIME types (e.g., SVG, PDF, executables)', () => {
    const svg = { name: 'script.svg', type: 'image/svg+xml', size: 1024 };
    const pdf = { name: 'doc.pdf', type: 'application/pdf', size: 1024 };
    expect(validateImageFile(svg).valid).toBe(false);
    expect(validateImageFile(pdf).valid).toBe(false);
  });

  it('rejects empty files and files exceeding the 15 MB upload cap', () => {
    expect(validateImageFile({ name: 'a.jpg', type: 'image/jpeg', size: 0 }).valid).toBe(false);
    expect(
      validateImageFile({
        name: 'huge.png',
        type: 'image/png',
        size: UPLOAD_CONFIG.maxFileSizeBytes + 1,
      }).valid
    ).toBe(false);
  });

  it('parses ISO event dates into eventYear and eventMonthDay for On This Day', () => {
    expect(parseEventDateMetadata('2023-05-26')).toEqual({
      eventDate: '2023-05-26',
      eventYear: 2023,
      eventMonthDay: '05-26',
    });
  });

  it('extracts approximate years from free-form dates without breaking', () => {
    expect(parseEventDateMetadata('March 2019')).toEqual({
      eventDate: 'March 2019',
      eventYear: 2019,
      eventMonthDay: null,
    });
    expect(parseEventDateMetadata('')).toEqual({
      eventDate: null,
      eventYear: null,
      eventMonthDay: null,
    });
  });

  it('sanitizes filenames against path traversal and special characters', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('.._.._etc_passwd');
    expect(sanitizeFilename('Graduation Day (2023)!.jpg')).toBe('Graduation_Day__2023__.jpg');
  });

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1024 * 500)).toBe('500.0 KB');
    expect(formatFileSize(3 * 1024 * 1024)).toBe('3.0 MB');
  });

  it('defines all 9 initial Batch 2023 albums (without Elementary) and 5 timeline chapters', () => {
    expect(INITIAL_ALBUMS).toHaveLength(9);
    const titles = INITIAL_ALBUMS.map((a) => a.title);
    expect(titles).not.toContain('Elementary Memories');
    expect(titles).toContain('Junior High School Memories');
    expect(titles).toContain('Senior High School Memories');
    expect(titles).toContain('Classroom Moments');
    expect(titles).toContain('School Activities');
    expect(titles).toContain('Intramurals');
    expect(titles).toContain('Educational Tours');
    expect(titles).toContain('Graduation Day');
    expect(titles).toContain('Batch 2023 Gatherings');
    expect(titles).toContain('Random Memories');

    expect(JOURNEY_CHAPTERS).toHaveLength(5);
    expect(JOURNEY_CHAPTERS.map((c) => c.title)).not.toContain('Elementary Days');
  });
});
