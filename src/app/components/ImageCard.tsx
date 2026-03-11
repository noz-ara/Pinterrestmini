import { useState } from 'react';
import { ImageMetadata } from '../types/image';
import { formatFileSize } from '../utils/imageProcessing';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { FileImage, Loader2, Trash2, Download } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';

interface ImageCardProps {
  image: ImageMetadata;
  onClick?: () => void;
  onDelete?: (id: string) => void;
  onDownload?: (image: ImageMetadata, type: 'original' | 'webp' | 'thumbnail') => void;
}

export function ImageCard({ image, onClick, onDelete, onDownload }: ImageCardProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [imgSrc] = useState(image.thumbnailUrl || image.url);

  return (
    <Card
      className="group relative overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 border-0 rounded-2xl bg-white will-change-transform"
      style={{ contain: 'content' }}
      onClick={onClick}
    >
      <div className="relative overflow-hidden">
        {/* Loading skeleton */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200 animate-pulse">
            <Loader2 className="h-8 w-8 animate-spin text-gray-300" />
          </div>
        )}

        {hasError ? (
          <div
            className="flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200"
            style={{ aspectRatio: `${image.width || 3}/${image.height || 4}` }}
          >
            <FileImage className="h-12 w-12 text-gray-300" />
          </div>
        ) : (
          <img
            src={imgSrc}
            alt={image.title || image.originalFilename}
            className="w-full object-cover transition-transform duration-500 group-hover:scale-105"
            style={{ display: isLoading ? 'none' : 'block' }}
            onLoad={() => setIsLoading(false)}
            onError={() => { setHasError(true); setIsLoading(false); }}
            loading="lazy"
            decoding="async"
          />
        )}

        {/* Format badge top-right */}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <Badge className="bg-black/60 text-white text-xs backdrop-blur-sm border-0">
            {image.format}
          </Badge>
        </div>
      </div>

      {/* Hover overlay */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 opacity-0 transition-all duration-300 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0">

        {/* Title */}
        {image.title && (
          <p className="text-white font-semibold text-sm mb-2 truncate">{image.title}</p>
        )}

        <div className="flex items-center gap-1.5 mb-2">
          <Badge className="bg-white/20 text-white border-0 text-xs backdrop-blur-sm">
            {image.format}
          </Badge>
          <Badge className="bg-emerald-500/80 text-white border-0 text-xs backdrop-blur-sm">
            WebP -{image.webpCompressionRatio?.toFixed(1)}%
          </Badge>
          {image.psnrWebp && (
            <Badge className="bg-blue-500/80 text-white border-0 text-xs backdrop-blur-sm">
              {image.psnrWebp.toFixed(1)} dB
            </Badge>
          )}
        </div>

        <div className="space-y-0.5 text-xs text-white/80">
          <div className="flex justify-between">
            <span>Gốc</span>
            <span className="font-medium">{formatFileSize(image.originalSize)}</span>
          </div>
          <div className="flex justify-between">
            <span>JPEG</span>
            <span className="font-medium text-blue-300">{formatFileSize(image.jpegSize)}</span>
          </div>
          <div className="flex justify-between">
            <span>WebP</span>
            <span className="font-medium text-emerald-300">{formatFileSize(image.webpSize)}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-2 flex gap-2">
          {onDownload && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-blue-500/70 hover:bg-blue-500 text-white text-xs py-1.5 transition-colors backdrop-blur-sm"
                >
                  <Download className="h-3 w-3" /> Tải về
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-40 z-50">
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDownload(image, 'original'); }}>
                  Bản Gốc ({formatFileSize(image.originalSize)})
                </DropdownMenuItem>
                {image.webpUrl && (
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDownload(image, 'webp'); }}>
                    Bản WebP ({formatFileSize(image.webpSize)})
                  </DropdownMenuItem>
                )}
                {image.thumbnailUrl && (
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDownload(image, 'thumbnail'); }}>
                    Bản Thu nhỏ
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {onDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(image.id); }}
              className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-red-500/70 hover:bg-red-500 text-white text-xs py-1.5 transition-colors backdrop-blur-sm"
            >
              <Trash2 className="h-3 w-3" /> Xóa
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
