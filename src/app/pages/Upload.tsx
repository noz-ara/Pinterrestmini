import { useState, useRef, useCallback } from 'react';
import { uploadImage, formatFileSize } from '../utils/imageProcessing';
import { ImageMetadata } from '../types/image';
import { Card } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Slider } from '../components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import {
  Upload as UploadIcon, Image as ImageIcon,
  CheckCircle2, Loader2, X, Tag, FileText, SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';

type UploadStep = 'idle' | 'reading' | 'jpeg' | 'webp' | 'saving' | 'done';

const STEPS: { key: UploadStep; label: string }[] = [
  { key: 'reading', label: 'Đọc ảnh gốc...' },
  { key: 'jpeg', label: 'Nén JPEG' },
  { key: 'webp', label: 'Nén WebP' },
  { key: 'saving', label: 'Lưu vào thư viện' },
  { key: 'done', label: 'Hoàn tất' },
];

export function Upload() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [jpegQuality, setJpegQuality] = useState(0.85);
  const [webpQuality, setWebpQuality] = useState(0.80);
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [step, setStep] = useState<UploadStep>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImageMetadata | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Chỉ hỗ trợ file ảnh');
      return;
    }
    setSelectedFile(file);
    setResult(null);
    setStep('idle');
    const url = URL.createObjectURL(file);
    setPreview(url);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, []);

  const runUpload = async () => {
    if (!selectedFile) return;

    const stepKeys: UploadStep[] = ['reading', 'jpeg', 'webp', 'saving'];
    let i = 0;
    const stepInterval = setInterval(() => {
      if (i < stepKeys.length) {
        setStep(stepKeys[i]);
        setProgress((i + 1) * 20);
        i++;
      } else {
        clearInterval(stepInterval);
      }
    }, 500);

    try {
      const data = await uploadImage({
        file: selectedFile,
        title: title || undefined,
        tags: tags || undefined,
        jpegQuality,
        webpQuality,
        onProgress: (p) => setProgress(p),
      });
      clearInterval(stepInterval);
      setStep('done');
      setProgress(100);
      setResult(data);
      toast.success('Upload thành công!');
    } catch (err: any) {
      clearInterval(stepInterval);
      setStep('idle');
      setProgress(0);
      toast.error(err.message || 'Upload thất bại. Backend có đang chạy không?');
    }
  };

  const reset = () => {
    setSelectedFile(null);
    setPreview(null);
    setResult(null);
    setStep('idle');
    setProgress(0);
    setTitle('');
    setTags('');
  };

  const isProcessing = step !== 'idle' && step !== 'done';
  const currentStepIndex = STEPS.findIndex(s => s.key === step);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-extrabold mb-1 bg-gradient-to-r from-pink-600 to-rose-500 bg-clip-text text-transparent">
          Upload & Nén ảnh
        </h1>
        <p className="text-gray-500">
          Pipeline: Input → Sampling → Quantization → Compression (JPEG/WebP) → Storage
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left column: Upload form */}
        <div className="space-y-5">
          {/* Drop zone */}
          <Card className="p-0 overflow-hidden border-2 border-dashed rounded-2xl transition-colors"
            style={{ borderColor: isDragging ? '#ec4899' : '#e5e7eb' }}>
            <div
              className={`p-8 text-center cursor-pointer transition-colors ${isDragging ? 'bg-pink-50' : 'hover:bg-gray-50'}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />

              {preview ? (
                <div className="relative inline-block">
                  <img src={preview} className="max-h-48 mx-auto rounded-xl object-contain" alt="preview" />
                  <button onClick={e => { e.stopPropagation(); reset(); }}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-pink-100 to-rose-100 flex items-center justify-center">
                    <UploadIcon className="h-7 w-7 text-pink-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-700">Kéo & thả ảnh vào đây</p>
                    <p className="text-sm text-gray-400">hoặc click để chọn file</p>
                  </div>
                  <p className="text-xs text-gray-300">PNG, JPG, WebP — tối đa 50 MB</p>
                </div>
              )}
            </div>
          </Card>

          {/* Metadata */}
          <Card className="p-5 rounded-2xl border-0 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <FileText className="h-4 w-4" /> Thông tin ảnh
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Tiêu đề</label>
                <input value={title} onChange={e => setTitle(e.target.value)}
                  placeholder="Nhập tiêu đề ảnh..."
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300" />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block flex items-center gap-1">
                  <Tag className="h-3 w-3" /> Tags (cách nhau bằng dấu phẩy)
                </label>
                <input value={tags} onChange={e => setTags(e.target.value)}
                  placeholder="nature, travel, landscape..."
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300" />
              </div>
            </div>
          </Card>

          {/* Quality sliders */}
          <Card className="p-5 rounded-2xl border-0 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4" /> Cấu hình nén
            </h2>
            <div className="space-y-5">
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-gray-600">Chất lượng JPEG</span>
                  <Badge variant="secondary">{Math.round(jpegQuality * 100)}%</Badge>
                </div>
                <Slider value={[jpegQuality]} onValueChange={v => setJpegQuality(v[0])}
                  min={0.1} max={1} step={0.05} />
              </div>
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-gray-600">Chất lượng WebP</span>
                  <Badge variant="secondary">{Math.round(webpQuality * 100)}%</Badge>
                </div>
                <Slider value={[webpQuality]} onValueChange={v => setWebpQuality(v[0])}
                  min={0.1} max={1} step={0.05} />
              </div>
            </div>
          </Card>

          {/* Upload button */}
          <button
            onClick={runUpload}
            disabled={!selectedFile || isProcessing}
            className="w-full py-3.5 rounded-2xl font-semibold text-white transition-all duration-200
              bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600
              shadow-lg shadow-pink-200 hover:shadow-pink-300
              disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" /> Đang xử lý...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <UploadIcon className="h-5 w-5" /> Upload & Nén ảnh
              </span>
            )}
          </button>
        </div>

        {/* Right column: Pipeline + Results */}
        <div className="space-y-5">
          {/* Pipeline visualization */}
          {(isProcessing || step === 'done') && (
            <Card className="p-5 rounded-2xl border-0 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Processing Pipeline</h2>
              <div className="space-y-2">
                {STEPS.map((s, idx) => {
                  const isDone = step === 'done' || idx < currentStepIndex;
                  const isCurrent = s.key === step;
                  return (
                    <div key={s.key} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all text-sm
                      ${isDone ? 'bg-emerald-50 text-emerald-700'
                        : isCurrent ? 'bg-pink-50 text-pink-700'
                          : 'bg-gray-50 text-gray-400'}`}>
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      ) : isCurrent ? (
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      ) : (
                        <div className="h-4 w-4 rounded-full border-2 border-gray-300 shrink-0" />
                      )}
                      {s.label}
                    </div>
                  );
                })}
              </div>
              {/* Progress bar */}
              <div className="mt-4 h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-pink-400 to-rose-400 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }} />
              </div>
            </Card>
          )}

          {/* Results */}
          {result ? (
            <Card className="p-5 rounded-2xl border-0 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Compression Results</h2>

              <Tabs defaultValue="preview">
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="preview">Xem ảnh</TabsTrigger>
                  <TabsTrigger value="stats">Thống kê</TabsTrigger>
                </TabsList>

                <TabsContent value="preview">
                  <Tabs defaultValue="original">
                    <TabsList className="grid w-full grid-cols-3 mb-3">
                      <TabsTrigger value="original">Gốc</TabsTrigger>
                      <TabsTrigger value="jpeg">JPEG</TabsTrigger>
                      <TabsTrigger value="webp">WebP</TabsTrigger>
                    </TabsList>
                    <TabsContent value="original">
                      <img src={result.url} className="w-full rounded-xl max-h-64 object-contain bg-gray-50" alt="original" />
                    </TabsContent>
                    <TabsContent value="jpeg">
                      <img src={result.url} className="w-full rounded-xl max-h-64 object-contain bg-gray-50" alt="jpeg" />
                    </TabsContent>
                    <TabsContent value="webp">
                      <img src={result.webpUrl} className="w-full rounded-xl max-h-64 object-contain bg-gray-50" alt="webp" />
                    </TabsContent>
                  </Tabs>
                </TabsContent>

                <TabsContent value="stats">
                  <div className="space-y-3">
                    <SizeBar label="Gốc" size={result.originalSize} maxSize={result.originalSize} color="bg-gray-300" />
                    <SizeBar label="JPEG" size={result.jpegSize} maxSize={result.originalSize} color="bg-blue-400"
                      savings={result.jpegCompressionRatio} psnr={result.psnrJpeg} />
                    <SizeBar label="WebP" size={result.webpSize} maxSize={result.originalSize} color="bg-emerald-400"
                      savings={result.webpCompressionRatio} psnr={result.psnrWebp} />
                  </div>
                </TabsContent>
              </Tabs>
            </Card>
          ) : !isProcessing ? (
            <Card className="flex min-h-[280px] items-center justify-center p-6 rounded-2xl border-0 shadow-sm">
              <div className="text-center text-gray-400 space-y-3">
                <ImageIcon className="mx-auto h-16 w-16 text-gray-200" />
                <p className="text-sm">Chọn ảnh và nhấn Upload để xem kết quả</p>
              </div>
            </Card>
          ) : null}

          {/* Pipeline info banner */}
          <div className="rounded-2xl bg-gradient-to-r from-pink-50 via-purple-50 to-blue-50 border border-purple-100 p-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Multimedia Pipeline</h3>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['1️⃣ Input', '→', '2️⃣ Sampling', '→', '3️⃣ Quantization', '→', '4️⃣ JPEG/WebP', '→', '5️⃣ Storage'].map((t, i) => (
                t === '→'
                  ? <span key={i} className="text-gray-300">{t}</span>
                  : <span key={i} className="rounded-lg bg-white border border-purple-100 px-2 py-1 text-gray-600 shadow-sm">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SizeBar({ label, size, maxSize, color, savings, psnr }: {
  label: string; size: number; maxSize: number; color: string; savings?: number; psnr?: number;
}) {
  const pct = maxSize > 0 ? (size / maxSize) * 100 : 0;
  return (
    <div>
      <div className="flex justify-between items-center mb-1 text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-gray-500">{formatFileSize(size)}</span>
          {savings !== undefined && (
            <Badge className="bg-emerald-500 text-white text-xs border-0">-{savings.toFixed(1)}%</Badge>
          )}
          {psnr !== undefined && (
            <Badge variant="outline" className="text-xs">{psnr.toFixed(1)} dB</Badge>
          )}
        </div>
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
