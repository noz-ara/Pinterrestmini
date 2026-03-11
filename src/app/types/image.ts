export interface ImageMetadata {
  id: string;
  originalFilename: string;
  url: string;             // original file URL
  thumbnailUrl: string;    // thumbnail JPEG
  webpUrl: string;         // WebP version

  width: number;
  height: number;
  format: 'JPEG' | 'WebP' | 'PNG' | 'GIF';

  originalSize: number;    // bytes
  jpegSize: number;
  webpSize: number;

  jpegCompressionRatio: number;  // 0–100%
  webpCompressionRatio: number;

  psnrJpeg?: number;       // dB
  psnrWebp?: number;
  loadTime?: number;       // ms

  title?: string;
  description?: string;
  tags?: string;           // comma-separated

  uploadedAt: Date;
}

export interface CompressionResult {
  original: { size: number; dataUrl: string };
  jpeg: { size: number; dataUrl: string; quality: number; psnr: number };
  webp: { size: number; dataUrl: string; quality: number; psnr: number };
}

export interface PagedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;   // current page (0-indexed)
  size: number;
}

export interface StatsResponse {
  totalImages: number;
  totalOriginalSize: number;
  avgJpegSavings: number;
  avgWebpSavings: number;
  avgPsnr: number;
}
