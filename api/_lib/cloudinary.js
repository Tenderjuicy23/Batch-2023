import fs from 'fs';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from './firebaseAdmin.js';

function readLocalEnvFallback() {
  try {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return {};
    const out = {};
    for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (key && val) out[key] = val;
    }
    return out;
  } catch {
    return {};
  }
}

function getCloudinaryClient() {
  let cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  let apiKey = process.env.CLOUDINARY_API_KEY;
  let apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    const localEnv = readLocalEnvFallback();
    cloudName = cloudName || localEnv.CLOUDINARY_CLOUD_NAME;
    apiKey = apiKey || localEnv.CLOUDINARY_API_KEY;
    apiSecret = apiSecret || localEnv.CLOUDINARY_API_SECRET;
  }

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(
      500,
      'Cloudinary credentials are not configured on the server (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudinary, cloudName, apiKey, apiSecret };
}

/**
 * Generates a signed upload payload for a PRIVATE pending photograph.
 * Uses Cloudinary `type: 'authenticated'` so public visitors CANNOT view or guess URLs
 * before an administrator approves the submission.
 */
export function createPendingUploadSignature({ uid, photoId }) {
  const { cloudinary, cloudName, apiKey, apiSecret } = getCloudinaryClient();
  const timestamp = Math.round(Date.now() / 1000);
  const publicId = `pending-uploads/${uid}/${photoId}/original`;

  const paramsToSign = {
    public_id: publicId,
    timestamp,
    type: 'authenticated',
    overwrite: 'false',
    unique_filename: 'false',
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    publicId,
    type: 'authenticated',
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}

/**
 * Generates a signed upload payload for a user's profile picture.
 */
export function createProfileUploadSignature({ uid }) {
  const { cloudinary, cloudName, apiKey, apiSecret } = getCloudinaryClient();
  const timestamp = Math.round(Date.now() / 1000);
  const publicId = `profile-pictures/${uid}/avatar_${timestamp}`;

  const paramsToSign = {
    public_id: publicId,
    timestamp,
    transformation: 'c_fill,g_face,w_400,h_400,q_auto,f_auto',
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    publicId,
    transformation: paramsToSign.transformation,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}

/**
 * Generates a signed upload payload for an admin-managed album cover.
 */
export function createAlbumCoverUploadSignature({ albumId }) {
  const { cloudinary, cloudName, apiKey, apiSecret } = getCloudinaryClient();
  const timestamp = Math.round(Date.now() / 1000);
  const publicId = `album-covers/${albumId}/cover_${timestamp}`;

  const paramsToSign = {
    public_id: publicId,
    timestamp,
    transformation: 'c_limit,w_1400,h_1000,q_auto,f_auto',
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    publicId,
    transformation: paramsToSign.transformation,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}

/**
 * Returns a signed, authenticated preview URL for a private pending photo.
 * Only called after verifying the requester is the uploader or an administrator.
 */
export function buildSignedPendingPreviewUrl(pendingPublicId) {
  const { cloudinary } = getCloudinaryClient();
  return cloudinary.url(pendingPublicId, {
    resource_type: 'image',
    type: 'authenticated',
    sign_url: true,
    secure: true,
    transformation: [{ width: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
  });
}

/**
 * Validates the private pending image on Cloudinary and atomically promotes it
 * from `type: 'authenticated'` (`pending-uploads/...`) to public `type: 'upload'`
 * (`published-photos/{albumId}/{photoId}`), returning optimized public + thumbnail URLs.
 */
export async function promotePendingAssetToPublished({ pendingPublicId, albumId, photoId }) {
  const { cloudinary } = getCloudinaryClient();

  // 1. Verify pending asset exists and is a valid image
  let resource;
  try {
    resource = await cloudinary.api.resource(pendingPublicId, {
      resource_type: 'image',
      type: 'authenticated',
    });
  } catch {
    throw new ApiError(404, 'The pending image could not be found in Cloudinary.');
  }

  const allowedFormats = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
  if (!resource.format || !allowedFormats.has(String(resource.format).toLowerCase())) {
    throw new ApiError(400, 'Uploaded asset is not a supported image format.');
  }

  const publishedPublicId = `published-photos/${albumId}/${photoId}`;

  // 2. Atomically move & promote from authenticated -> public upload
  const renamed = await cloudinary.uploader.rename(pendingPublicId, publishedPublicId, {
    resource_type: 'image',
    type: 'authenticated',
    to_type: 'upload',
    overwrite: true,
    invalidate: true,
  });

  const version = renamed.version;

  // 3. Build optimized responsive display & thumbnail delivery URLs (auto WebP/AVIF + auto quality)
  const publishedUrl = cloudinary.url(publishedPublicId, {
    resource_type: 'image',
    type: 'upload',
    version,
    secure: true,
    transformation: [{ width: 2400, height: 2400, crop: 'limit', quality: 'auto:good', fetch_format: 'auto' }],
  });

  const thumbnailUrl = cloudinary.url(publishedPublicId, {
    resource_type: 'image',
    type: 'upload',
    version,
    secure: true,
    transformation: [{ width: 640, height: 960, crop: 'limit', quality: 'auto:eco', fetch_format: 'auto' }],
  });

  return {
    publishedStoragePath: publishedPublicId,
    thumbnailPath: publishedPublicId,
    publishedUrl,
    thumbnailUrl,
    width: Number(renamed.width || resource.width || 0) || null,
    height: Number(renamed.height || resource.height || 0) || null,
  };
}

/**
 * Safely deletes a pending (`authenticated`) or published (`upload`) Cloudinary asset.
 */
export async function destroyCloudinaryAsset(publicId, type = 'upload') {
  if (!publicId) return;
  try {
    const { cloudinary } = getCloudinaryClient();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      type,
      invalidate: true,
    });
  } catch {
    // Non-fatal cleanup if asset was already removed
  }
}

export async function checkPendingAssetExists(publicId) {
  if (!publicId) return false;
  try {
    const { cloudinary } = getCloudinaryClient();
    await cloudinary.api.resource(publicId, {
      resource_type: 'image',
      type: 'authenticated',
    });
    return true;
  } catch {
    return false;
  }
}
