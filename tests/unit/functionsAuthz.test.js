import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const authz = require('../../functions/src/utils/authz');
const exportedFunctions = require('../../functions/index');

describe('Cloud Functions Backend Integrity', () => {
  it('exports all required auth, moderation, photo, and admin Cloud Functions', () => {
    const expectedExports = [
      'approveUserAccount',
      'updateUserAccount',
      'syncPublicProfile',
      'approvePhotoSubmission',
      'rejectPhotoSubmission',
      'deletePhoto',
      'checkDuplicatePhoto',
      'resubmitRejectedPhoto',
      'updatePublishedPhoto',
      'manageAlbum',
      'updateSiteSettings',
      'resolveCorrectionRequest',
    ];

    for (const fnName of expectedExports) {
      expect(exportedFunctions[fnName], `Missing export: ${fnName}`).toBeDefined();
    }
  });

  it('sanitizes strings safely and enforces maximum length', () => {
    expect(authz.sanitizeString('  Batch 2023  ', 50)).toBe('Batch 2023');
    expect(authz.sanitizeString('abcdefghij', 5)).toBe('abcde');
    expect(authz.sanitizeString(null, 20, 'fallback')).toBe('fallback');
  });

  it('parses event dates consistently on the backend', () => {
    expect(authz.parseEventDateParts('2023-06-15')).toEqual({
      eventDate: '2023-06-15',
      eventYear: 2023,
      eventMonthDay: '06-15',
    });
    expect(authz.parseEventDateParts('1990-01-01').eventYear).toBeNull();
  });

  it('builds valid Firebase Storage download URLs', () => {
    const url = authz.buildDownloadUrl(
      'sjski-batch23.firebasestorage.app',
      'published-photos/graduation-day/photo1.webp',
      'abc-token-123'
    );
    expect(url).toContain('sjski-batch23.firebasestorage.app');
    expect(url).toContain(encodeURIComponent('published-photos/graduation-day/photo1.webp'));
    expect(url).toContain('token=abc-token-123');
  });
});
