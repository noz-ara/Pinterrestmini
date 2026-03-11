import { ImageMetadata, PagedResponse, StatsResponse } from '../types/image';

const API_BASE = 'http://localhost:8080/api';

// ── Fetch helpers ──────────────────────────────────────────────────────────

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',   // Always bypass browser cache → gallery shows fresh images
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `API Error ${res.status}`);
  }
  return res.json();
}

// ── Images API ─────────────────────────────────────────────────────────────

export async function fetchImages(page = 0, size = 20): Promise<PagedResponse<ImageMetadata>> {
  const raw = await api<any>(`/images?page=${page}&size=${size}`);
  return mapPagedResponse(raw);
}

export async function fetchImageById(id: string): Promise<ImageMetadata> {
  const raw = await api<any>(`/images/${id}`);
  return mapImage(raw);
}

export async function searchImages(query: string, page = 0, size = 20): Promise<PagedResponse<ImageMetadata>> {
  const raw = await api<any>(`/images/search?q=${encodeURIComponent(query)}&page=${page}&size=${size}`);
  return mapPagedResponse(raw);
}

export async function fetchStats(): Promise<StatsResponse> {
  return api<StatsResponse>('/images/stats');
}

export async function deleteImage(id: string): Promise<void> {
  await api(`/images/${id}`, { method: 'DELETE' });
}

// ── Upload API ─────────────────────────────────────────────────────────────

export interface UploadOptions {
  file: File;
  title?: string;
  description?: string;
  tags?: string;
  jpegQuality?: number;
  webpQuality?: number;
  onProgress?: (percent: number) => void;
}

export async function uploadImage(options: UploadOptions): Promise<ImageMetadata> {
  const { file, title, description, tags, jpegQuality, webpQuality, onProgress } = options;

  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  if (description) formData.append('description', description);
  if (tags) formData.append('tags', tags);
  if (jpegQuality !== undefined) formData.append('jpegQuality', String(jpegQuality));
  if (webpQuality !== undefined) formData.append('webpQuality', String(webpQuality));

  // Simulate progress steps while waiting for server
  let progressTimer: ReturnType<typeof setInterval> | null = null;
  if (onProgress) {
    let step = 10;
    progressTimer = setInterval(() => {
      if (step < 90) {
        onProgress(step);
        step += 15;
      }
    }, 400);
  }

  try {
    const raw = await api<any>('/images/upload', { method: 'POST', body: formData });
    onProgress?.(100);
    return mapImage(raw);
  } finally {
    if (progressTimer) clearInterval(progressTimer);
  }
}

// ── Mappers ────────────────────────────────────────────────────────────────

function mapImage(raw: any): ImageMetadata {
  return {
    ...raw,
    uploadedAt: new Date(raw.uploadedAt),
  };
}

function mapPagedResponse(raw: any): PagedResponse<ImageMetadata> {
  return {
    ...raw,
    content: (raw.content || []).map(mapImage),
  };
}

// ── Local compression helpers (kept for Upload page preview) ───────────────

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

// ── Download helper ────────────────────────────────────────────────────────

export async function downloadImageFile(url: string, filename: string): Promise<void> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Network response was not ok');
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  } catch (error) {
    console.warn('Download via fetch failed (likely CORS), falling back to window.open', error);
    window.open(url, '_blank');
  }
}
