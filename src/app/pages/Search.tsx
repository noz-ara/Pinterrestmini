import { useState, useEffect, useCallback, useRef } from 'react';
import Masonry, { ResponsiveMasonry } from 'react-responsive-masonry';
import { ImageCard } from '../components/ImageCard';
import { ImageMetadata } from '../types/image';
import { fetchImages, searchImages, deleteImage } from '../utils/imageProcessing';
import { Search as SearchIcon, X, Loader2, ImageIcon, SlidersHorizontal } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';

const FORMAT_TAGS = ['JPEG', 'WebP', 'PNG'];
const SORT_OPTIONS = [
    { value: 'newest', label: 'Mới nhất' },
    { value: 'oldest', label: 'Cũ nhất' },
];

export function Search() {
    const [query, setQuery] = useState('');
    const [images, setImages] = useState<ImageMetadata[]>([]);
    const [loading, setLoading] = useState(false);
    const [formatFilter, setFormatFilter] = useState<string | null>(null);
    const [total, setTotal] = useState(0);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const doSearch = useCallback(async (q: string) => {
        setLoading(true);
        try {
            let data;
            if (q.trim()) {
                data = await searchImages(q.trim(), 0, 40);
            } else {
                data = await fetchImages(0, 40);
            }

            let results = data.content;
            if (formatFilter) {
                results = results.filter(img => img.format === formatFilter);
            }

            setImages(results);
            setTotal(data.totalElements);
        } catch {
            toast.error('Không thể kết nối backend');
        } finally {
            setLoading(false);
        }
    }, [formatFilter]);

    // Debounce search
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => doSearch(query), 300);
        return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    }, [query, doSearch]);

    const handleDelete = async (id: string) => {
        try {
            await deleteImage(id);
            setImages(prev => prev.filter(img => img.id !== String(id)));
            toast.success('Đã xóa ảnh');
        } catch {
            toast.error('Không thể xóa ảnh');
        }
    };

    return (
        <div className="container mx-auto px-4 py-8">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-4xl font-extrabold mb-1 bg-gradient-to-r from-violet-600 to-purple-500 bg-clip-text text-transparent">
                    Tìm kiếm ảnh
                </h1>
                <p className="text-gray-500">Tìm theo tên file, tiêu đề, tags hoặc mô tả</p>
            </div>

            {/* Search bar */}
            <div className="relative mb-5">
                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Tìm kiếm... (tên file, tag, tiêu đề)"
                    className="w-full rounded-2xl border border-gray-200 bg-white pl-12 pr-12 py-3.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-300 transition-all"
                />
                {query && (
                    <button onClick={() => setQuery('')}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            {/* Filters row */}
            <div className="flex items-center gap-2 mb-6 flex-wrap">
                <SlidersHorizontal className="h-4 w-4 text-gray-400 shrink-0" />
                <span className="text-xs text-gray-400">Format:</span>
                {FORMAT_TAGS.map(fmt => (
                    <button
                        key={fmt}
                        onClick={() => setFormatFilter(formatFilter === fmt ? null : fmt)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all
              ${formatFilter === fmt
                                ? 'bg-violet-500 text-white shadow-md'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                        {fmt}
                    </button>
                ))}
                {formatFilter && (
                    <button onClick={() => setFormatFilter(null)}
                        className="text-xs text-gray-400 hover:text-gray-600 ml-1">
                        <X className="h-3 w-3 inline" /> Reset
                    </button>
                )}

                {/* Result count */}
                <div className="ml-auto">
                    {!loading && (
                        <span className="text-xs text-gray-400">
                            {query ? `${images.length} kết quả cho "${query}"` : `${images.length} ảnh`}
                        </span>
                    )}
                </div>
            </div>

            {/* Results */}
            {loading ? (
                <div className="flex justify-center items-center min-h-[40vh]">
                    <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
                </div>
            ) : images.length === 0 ? (
                <div className="flex flex-col items-center justify-center min-h-[40vh] space-y-3">
                    <ImageIcon className="h-16 w-16 text-gray-200" />
                    <p className="text-gray-400 font-medium">
                        {query ? `Không tìm thấy ảnh cho "${query}"` : 'Chưa có ảnh trong thư viện'}
                    </p>
                    {query && (
                        <button onClick={() => setQuery('')}
                            className="text-sm text-violet-500 hover:text-violet-600">
                            Xóa từ khóa tìm kiếm
                        </button>
                    )}
                </div>
            ) : (
                <ResponsiveMasonry columnsCountBreakPoints={{ 350: 1, 750: 2, 900: 3, 1200: 4 }}>
                    <Masonry gutter="14px">
                        {images.map(image => (
                            <ImageCard
                                key={image.id}
                                image={image}
                                onDelete={handleDelete}
                            />
                        ))}
                    </Masonry>
                </ResponsiveMasonry>
            )}
        </div>
    );
}
