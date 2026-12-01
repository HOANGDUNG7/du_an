const OPTIMIZE_THRESHOLD_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_DIMENSION = 3840; // Giữ độ nét 4K cho banner & ảnh sản phẩm

/**
 * Tự động tối ưu ảnh nặng (> 4 MB) hoặc định dạng đặc biệt sang WebP chất lượng cao (0.92).
 * Giúp ảnh PNG/JPG 6–20 MB giảm còn ~400–800 KB, tải lên tức thì và không bao giờ đứt kết nối.
 */
export async function prepareUploadImage(file) {
  if (!file || typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  const isStandardType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  if (file.size <= OPTIMIZE_THRESHOLD_BYTES && isStandardType) {
    return file;
  }

  try {
    const bitmap = await loadImageElement(file);
    let width = bitmap.naturalWidth || bitmap.width;
    let height = bitmap.naturalHeight || bitmap.height;
    if (!width || !height) return file;

    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.92);
    });

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}
