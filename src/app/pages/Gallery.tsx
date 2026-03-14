import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router';
import Masonry, { ResponsiveMasonry } from 'react-responsive-masonry';
import { ImageCard } from '../components/ImageCard';
import { ImageMetadata } from '../types/image';
import { fetchImages, fetchStats, deleteImage, formatFileSize, downloadImageFile } from '../utils/imageProcessing';
import { Loader2, ImageIcon, TrendingUp, Zap, Shield, Download, ChevronDown } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/dropdown-menu';
import { toast } from 'sonner';

export function Gallery() {
  const [images, setImages] = useState<ImageMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedImage, setSelectedImage] = useState<ImageMetadata | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [stats, setStats] = useState<{ totalImages: number; avgWebpSavings: number; avgPsnr: number }>({ totalImages: 0, avgWebpSavings: 0, avgPsnr: 0 });
  const [backendOnline, setBackendOnline] = useState(true);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

  // Refetch whenever user navigates to Gallery (location.key changes each visit)
  useEffect(() => {
    let cancelled = false;

    setImages([]);
    setPage(0);
    setHasMore(true);
    setLoading(true);
    setBackendOnline(true);

    async function init() {
      // ── Images (critical) ────────────────────────────────────────────────
      try {
        const pageData = await fetchImages(0, 20);
        if (cancelled) return;
        setImages(pageData.content);
        setHasMore(pageData.number < pageData.totalPages - 1);
      } catch {
        if (cancelled) return;
        setBackendOnline(false);
        setLoading(false);
        return;
      }

      setLoading(false); // images ready, show gallery

      // ── Stats (non-critical, fail silently) ──────────────────────────────
      try {
        const statsData = await fetchStats();
        if (cancelled) return;
        setStats({
          totalImages: statsData.totalImages,
          avgWebpSavings: statsData.avgWebpSavings,
          avgPsnr: statsData.avgPsnr,
        });
      } catch {
        // stats failure doesn't break the gallery
      }
    }

    init();

    return () => { cancelled = true; };
  }, [location.key]);


  // Infinite scroll — IntersectionObserver
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const data = await fetchImages(nextPage, 20);
      setImages(prev => [...prev, ...data.content]);
      setPage(nextPage);
      setHasMore(nextPage < data.totalPages - 1);
    } catch {
      // ignore
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, page]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    observerRef.current = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) loadMore(); },
      { threshold: 0.1 }
    );
    observerRef.current.observe(sentinelRef.current);
    return () => observerRef.current?.disconnect();
  }, [loadMore]);

  const handleDelete = async (id: string) => {
    try {
      await deleteImage(id);
      setImages(prev => prev.filter(img => img.id !== String(id)));
      // Update stats count immediately without a full refetch
      setStats(prev => ({ ...prev, totalImages: Math.max(0, prev.totalImages - 1) }));
      toast.success('Đã xóa ảnh');
    } catch {
      toast.error('Không thể xóa ảnh');
    }
  };

  const handleDownload = async (image: ImageMetadata, type: 'original' | 'webp' | 'thumbnail') => {
    try {
      toast.info('Đang chuẩn bị tải xuống...');
      let url = image.url;
      let suffix = '';
      
      if (type === 'webp') {
        url = image.webpUrl || image.url;
        suffix = '-webp';
      } else if (type === 'thumbnail') {
        url = image.thumbnailUrl || image.url;
        suffix = '-thumb';
      }

      const filename = image.originalFilename || `image-${image.id}.jpg`;
      const nameParts = filename.split('.');
      const ext = type === 'webp' ? 'webp' : (nameParts.length > 1 ? nameParts.pop() : 'jpg');
      const baseName = nameParts.join('.');

      await downloadImageFile(url, `${baseName}${suffix}.${ext}`);
      toast.success('Tải xuống thành công');
    } catch {
      toast.error('Không thể tải xuống ảnh');
    }
  };

  // ── Loading skeleton ────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="mx-auto h-12 w-12 animate-spin text-pink-500" />
          <p className="text-gray-500 font-medium">Đang tải thư viện ảnh...</p>
        </div>
      </div>
    );
  }

  // ── Backend offline ─────────────────────────────────────────────────────
  if (!backendOnline) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center space-y-4 max-w-md mx-auto px-8">
          <div className="h-20 w-20 rounded-full bg-red-50 flex items-center justify-center mx-auto">
            <Shield className="h-10 w-10 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Backend chưa khởi động</h2>
          <p className="text-gray-500 text-sm">
            Vui lòng chạy Spring Boot server:<br />
            <code className="mt-2 inline-block bg-gray-100 rounded-lg px-3 py-2 text-xs font-mono">
              cd pinterest-backend && ./mvnw spring-boot:run
            </code>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {/* ── Hero stats bar ─────────────────────────────────────────────── */}
      <div className="mb-8">
        <h1 className="text-4xl font-extrabold mb-1 bg-gradient-to-r from-pink-600 via-rose-500 to-orange-400 bg-clip-text text-transparent">
          Multimedia Gallery
        </h1>
        <p className="text-gray-500 mb-5">Khám phá thư viện với pipeline nén đa phương tiện</p>

        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-2xl bg-gradient-to-br from-pink-50 to-rose-50 border border-pink-100 px-5 py-4 flex items-center gap-3">
            <ImageIcon className="h-7 w-7 text-pink-500 shrink-0" />
            <div>
              <p className="text-2xl font-bold text-pink-700">{stats.totalImages}</p>
              <p className="text-xs text-pink-500">ảnh trong thư viện</p>
            </div>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 px-5 py-4 flex items-center gap-3">
            <Zap className="h-7 w-7 text-emerald-500 shrink-0" />
            <div>
              <p className="text-2xl font-bold text-emerald-700">~{(stats.avgWebpSavings ?? 0).toFixed(1)}%</p>
              <p className="text-xs text-emerald-500">tiết kiệm WebP</p>
            </div>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 px-5 py-4 flex items-center gap-3">
            <TrendingUp className="h-7 w-7 text-blue-500 shrink-0" />
            <div>
              <p className="text-2xl font-bold text-blue-700">{(stats.avgPsnr ?? 0).toFixed(1)} dB</p>
              <p className="text-xs text-blue-500">PSNR trung bình</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Masonry Grid ──────────────────────────────────────────────── */}
      {images.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] space-y-4">
          <ImageIcon className="h-20 w-20 text-gray-200" />
          <p className="text-gray-400 text-lg font-medium">Chưa có ảnh nào</p>
          <p className="text-gray-300 text-sm">Upload ảnh đầu tiên của bạn!</p>
        </div>
      ) : (
        <ResponsiveMasonry columnsCountBreakPoints={{ 350: 1, 750: 2, 900: 3, 1200: 4 }}>
          <Masonry gutter="14px">
            {images.map(image => (
              <ImageCard
                key={image.id}
                image={image}
                onClick={() => setSelectedImage(image)}
                onDelete={handleDelete}
                onDownload={handleDownload}
              />
            ))}
          </Masonry>
        </ResponsiveMasonry>
      )}

      {/* Infinite scroll sentinel */}
      <div ref={sentinelRef} className="h-10 mt-8 flex items-center justify-center">
        {loadingMore && <Loader2 className="h-6 w-6 animate-spin text-pink-400" />}
        {!hasMore && images.length > 0 && (
          <p className="text-xs text-gray-300">Đã hiển thị tất cả {images.length} ảnh</p>
        )}
      </div>

      {/* ── Image Detail Dialog ──────────────────────────────────────── */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <div className="flex items-center justify-between pr-8">
              <DialogTitle className="text-lg font-bold">
                {selectedImage?.title || selectedImage?.originalFilename}
              </DialogTitle>
              {selectedImage && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 bg-pink-500 hover:bg-pink-600 text-white px-4 py-2 rounded-lg text-sm transition-colors font-medium cursor-pointer">
                      <Download className="h-4 w-4" /> Tải về <ChevronDown className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 z-50">
                    <DropdownMenuItem onClick={() => handleDownload(selectedImage, 'original')}>
                      Bản Gốc ({formatFileSize(selectedImage.originalSize)})
                    </DropdownMenuItem>
                    {selectedImage.webpUrl && (
                      <DropdownMenuItem onClick={() => handleDownload(selectedImage, 'webp')}>
                        Bản nén WebP ({formatFileSize(selectedImage.webpSize)})
                      </DropdownMenuItem>
                    )}
                    {selectedImage.thumbnailUrl && (
                      <DropdownMenuItem onClick={() => handleDownload(selectedImage, 'thumbnail')}>
                        Bản thu nhỏ (Thumbnail)
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </DialogHeader>
          {selectedImage && (
            <div className="space-y-5">
              <img
                src={selectedImage.url}
                alt={selectedImage.title || selectedImage.originalFilename}
                className="w-full rounded-xl object-cover max-h-[60vh]"
              />
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-gray-50 p-4 space-y-2">
                  <h3 className="font-semibold text-gray-700 text-sm">Thông tin ảnh</h3>
                  <InfoRow label="Kích thước" value={`${selectedImage.width} × ${selectedImage.height}`} />
                  <InfoRow label="Định dạng" value={<Badge variant="secondary">{selectedImage.format}</Badge>} />
                  <InfoRow label="Upload" value={selectedImage.uploadedAt.toLocaleDateString('vi-VN')} />
                  {selectedImage.tags && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {selectedImage.tags.split(',').map(tag => (
                        <Badge key={tag} variant="outline" className="text-xs">{tag.trim()}</Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl bg-gray-50 p-4 space-y-2">
                  <h3 className="font-semibold text-gray-700 text-sm">Nén & Tối ưu</h3>
                  <InfoRow label="Gốc" value={formatFileSize(selectedImage.originalSize)} />
                  <InfoRow label="JPEG" value={<span className="text-blue-600 font-medium">{formatFileSize(selectedImage.jpegSize)} <span className="text-blue-400 text-xs">(-{selectedImage.jpegCompressionRatio?.toFixed(1)}%)</span></span>} />
                  <InfoRow label="WebP" value={<span className="text-emerald-600 font-medium">{formatFileSize(selectedImage.webpSize)} <span className="text-emerald-400 text-xs">(-{selectedImage.webpCompressionRatio?.toFixed(1)}%)</span></span>} />
                  {selectedImage.psnrJpeg && <InfoRow label="PSNR JPEG" value={`${selectedImage.psnrJpeg.toFixed(1)} dB`} />}
                  {selectedImage.psnrWebp && <InfoRow label="PSNR WebP" value={`${selectedImage.psnrWebp.toFixed(1)} dB`} />}
                  {selectedImage.loadTime && <InfoRow label="Load time" value={`${selectedImage.loadTime} ms`} />}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
