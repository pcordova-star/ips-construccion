
// Based on user-provided solution to ensure image integrity for jsPDF.
// This utility normalizes any image source into a reliable data URL.

/**
 * Converts an image from a URL to a Data URL string.
 * @param url The URL of the image to convert.
 * @param target The target format ('png' or 'jpeg'). Defaults to 'jpeg' for better compatibility.
 * @param quality The quality for JPEG compression (0 to 1).
 * @returns A promise that resolves with the Data URL string.
 */
export async function urlToDataURL(url: string, target: 'png' | 'jpeg' = 'jpeg', quality = 0.92): Promise<string> {
  // 1. Fetch the image as a Blob to handle CORS and ensure complete download.
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to download image: ${res.status} ${res.statusText}`);
  }
  const blob = await res.blob();

  // 2. Use a canvas to normalize the image (converts WebP, etc., to a standard format).
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  // If using JPEG, draw a white background to prevent transparency issues.
  if (target === 'jpeg') {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  
  ctx.drawImage(bitmap, 0, 0);

  const mime = target === 'png' ? 'image/png' : 'image/jpeg';
  const dataURL = canvas.toDataURL(mime, quality);

  bitmap.close();
  return dataURL;
}


/**
 * Normalizes an existing Data URL by drawing it onto a canvas and re-exporting it.
 * This is useful for converting formats (e.g., PNG to JPEG) or ensuring integrity.
 * @param dataUrl The source Data URL string.
 * @param target The target format ('png' or 'jpeg'). Defaults to 'jpeg'.
 * @param quality The quality for JPEG compression.
 * @returns A promise that resolves with the new, normalized Data URL string.
 */
export function normalizeDataURL(dataUrl: string, target: 'png' | 'jpeg' = 'jpeg', quality = 0.92): Promise<string> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return reject(new Error('Canvas 2D context not available'));
            }

            if (target === 'jpeg') {
                ctx.fillStyle = 'white';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }

            ctx.drawImage(img, 0, 0);
            const mime = target === 'png' ? 'image/png' : 'image/jpeg';
            const resultDataURL = canvas.toDataURL(mime, quality);
            resolve(resultDataURL);
        };
        img.onerror = (err) => {
            reject(new Error('Failed to load image from data URL.'));
        };
        img.src = dataUrl;
    });
}
