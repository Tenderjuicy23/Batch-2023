import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createPendingUploadSignature, buildSignedPendingPreviewUrl } from '../../api/_lib/cloudinary.js';
import { sanitizeString, parseEventDateParts, slugify } from '../../api/_lib/firebaseAdmin.js';

describe('Cloudinary & Vercel Serverless API Helpers', () => {
  const prevEnv = { ...process.env };

  beforeAll(() => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-batch23-cloud';
    process.env.CLOUDINARY_API_KEY = '1234567890';
    process.env.CLOUDINARY_API_SECRET = 'test_secret_key_for_unit_tests';
  });

  afterAll(() => {
    process.env = prevEnv;
  });

  it('signs private authenticated pending upload requests scoped to user and photoId', () => {
    const signed = createPendingUploadSignature({ uid: 'user123', photoId: 'photoABC' });
    expect(signed.cloudName).toBe('demo-batch23-cloud');
    expect(signed.type).toBe('authenticated');
    expect(signed.publicId).toBe('pending-uploads/user123/photoABC/original');
    expect(signed.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(signed.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-batch23-cloud/image/upload');
  });

  it('generates signed authenticated delivery URLs for private pending previews', () => {
    const url = buildSignedPendingPreviewUrl('pending-uploads/user123/photoABC/original');
    expect(url).toContain('https://res.cloudinary.com/demo-batch23-cloud/image/authenticated/');
    expect(url).toContain('/s--');
  });

  it('sanitizes strings, slugs, and event dates consistently', () => {
    expect(sanitizeString('  Batch 2023  ', 20)).toBe('Batch 2023');
    expect(slugify('Senior High School Memories!')).toBe('senior-high-school-memories');
    expect(parseEventDateParts('2023-06-15')).toEqual({
      eventDate: '2023-06-15',
      eventYear: 2023,
      eventMonthDay: '06-15',
    });
  });
});
