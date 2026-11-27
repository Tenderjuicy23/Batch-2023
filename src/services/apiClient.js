import { auth } from './firebase';

/**
 * Calls the secure `/api/backend` serverless endpoint with the current user's
 * verified Firebase Auth ID token.
 */
export async function callBackendApi(action, payload = {}) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }

  const idToken = await user.getIdToken();
  const response = await fetch('/api/backend', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Server request failed (${response.status}).`);
  }
  return data;
}

/**
 * Uploads an image Blob/File directly to Cloudinary using server-signed parameters,
 * reporting real-time upload progress (0..100).
 */
export function uploadSignedToCloudinary({ file, signedParams, onProgress }) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signedParams.apiKey);
    formData.append('timestamp', String(signedParams.timestamp));
    formData.append('signature', signedParams.signature);
    formData.append('public_id', signedParams.publicId);

    if (signedParams.type) {
      formData.append('type', signedParams.type);
    }
    if (signedParams.transformation) {
      formData.append('transformation', signedParams.transformation);
    }
    if (signedParams.type === 'authenticated') {
      formData.append('overwrite', 'false');
      formData.append('unique_filename', 'false');
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', signedParams.uploadUrl);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      let json = {};
      try {
        json = JSON.parse(xhr.responseText || '{}');
      } catch {
        // ignore parse failure
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(json);
      } else {
        reject(new Error(json?.error?.message || `Cloudinary upload failed (${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading image to Cloudinary.'));
    xhr.send(formData);
  });
}
