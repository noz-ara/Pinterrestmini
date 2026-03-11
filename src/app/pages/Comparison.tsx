import { useState, useEffect } from 'react';
import { fetchImages, fetchStats, formatFileSize } from '../utils/imageProcessing';
import { ImageMetadata, StatsResponse } from '../types/image';
import { Card } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Loader2 } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, ScatterChart, Scatter, ZAxis,
} from 'recharts';

export function Comparison() {
  const [images, setImages] = useState<ImageMetadata[]>([]);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [pageData, statsData] = await Promise.all([fetchImages(0, 20), fetchStats()]);
        setImages(pageData.content);
        setStats(statsData);
      } catch { /* backend offline */ }
      finally { setLoading(false); }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-pink-400" />
      </div>
    );
  }

  const chartData = images.slice(0, 10).map((img, i) => ({
    name: img.title ? img.title.slice(0, 10) : `Ảnh ${i + 1}`,
    'Gốc (KB)': Math.round((img.originalSize || 0) / 1024),
    'JPEG (KB)': Math.round((img.jpegSize || 0) / 1024),
    'WebP (KB)': Math.round((img.webpSize || 0) / 1024),
  }));

  const qualityData = images.slice(0, 10).map((img, i) => ({
    name: img.title ? img.title.slice(0, 10) : `Ảnh ${i + 1}`,
    'PSNR JPEG': img.psnrJpeg,
    'PSNR WebP': img.psnrWebp,
    'Load Time (ms)': img.loadTime,
  }));

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-extrabold mb-1 bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
          So sánh Nén ảnh
        </h1>
        <p className="text-gray-500">Phân tích hiệu suất JPEG vs WebP trên toàn bộ thư viện</p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-5 md:grid-cols-3 mb-8">
        <Card className="p-5 rounded-2xl border-0 shadow-sm bg-gradient-to-br from-gray-50 to-gray-100">
          <p className="text-xs text-gray-500 mb-1">Dung lượng trung bình (Gốc)</p>
          <p className="text-3xl font-bold text-gray-800">
            {stats ? formatFileSize(stats.totalOriginalSize / Math.max(stats.totalImages, 1)) : '—'}
          </p>
          <Badge variant="outline" className="mt-2">Baseline</Badge>
        </Card>

        <Card className="p-5 rounded-2xl border-0 shadow-sm bg-gradient-to-br from-blue-50 to-blue-100">
          <p className="text-xs text-blue-600 mb-1">Tiết kiệm JPEG (trung bình)</p>
          <p className="text-3xl font-bold text-blue-800">
            {stats?.avgJpegSavings.toFixed(1)}%
          </p>
          <Badge className="mt-2 bg-blue-600 border-0">JPEG Compression</Badge>
        </Card>

        <Card className="p-5 rounded-2xl border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-emerald-100">
          <p className="text-xs text-emerald-600 mb-1">Tiết kiệm WebP (trung bình)</p>
          <p className="text-3xl font-bold text-emerald-800">
            {stats?.avgWebpSavings.toFixed(1)}%
          </p>
          <Badge className="mt-2 bg-emerald-600 border-0">WebP Compression</Badge>
        </Card>
      </div>

      {images.length === 0 ? (
        <Card className="flex items-center justify-center min-h-[300px] rounded-2xl border-0 shadow-sm">
          <p className="text-gray-400">Chưa có dữ liệu. Hãy upload ảnh trước!</p>
        </Card>
      ) : (
        <>
          {/* Bar chart — file sizes */}
          <Card className="p-6 mb-6 rounded-2xl border-0 shadow-sm">
            <h2 className="text-base font-semibold text-gray-700 mb-4">File Size: Original vs JPEG vs WebP</h2>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis label={{ value: 'KB', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                <Tooltip formatter={(v: any) => `${v} KB`} />
                <Legend />
                <Bar dataKey="Gốc (KB)" fill="#d1d5db" radius={[4, 4, 0, 0]} />
                <Bar dataKey="JPEG (KB)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="WebP (KB)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          {/* Line chart — PSNR + load time */}
          <Card className="p-6 mb-6 rounded-2xl border-0 shadow-sm">
            <h2 className="text-base font-semibold text-gray-700 mb-4">Image Quality (PSNR) & Load Time</h2>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={qualityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" label={{ value: 'dB', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" label={{ value: 'ms', angle: 90, position: 'insideRight', fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="PSNR JPEG" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="left" type="monotone" dataKey="PSNR WebP" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="Load Time (ms)" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          {/* Detail table */}
          <Card className="p-6 rounded-2xl border-0 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-gray-700 mb-4">Detailed Comparison</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['#', 'Tên file', 'Kích thước', 'Định dạng', 'Gốc', 'JPEG', '% JPEG', 'WebP', '% WebP', 'PSNR', 'Load'].map(h => (
                    <th key={h} className="text-left py-2 px-2 text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {images.map((img, i) => (
                  <tr key={img.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="py-2 px-2 text-gray-400">{i + 1}</td>
                    <td className="py-2 px-2 font-medium text-gray-700 max-w-[120px] truncate">
                      {img.title || img.originalFilename}
                    </td>
                    <td className="py-2 px-2 text-gray-500">{img.width}×{img.height}</td>
                    <td className="py-2 px-2"><Badge variant="outline" className="text-xs">{img.format}</Badge></td>
                    <td className="py-2 px-2">{formatFileSize(img.originalSize)}</td>
                    <td className="py-2 px-2 text-blue-600 font-medium">{formatFileSize(img.jpegSize)}</td>
                    <td className="py-2 px-2"><Badge className="bg-blue-100 text-blue-700 border-0 text-xs">-{img.jpegCompressionRatio?.toFixed(1)}%</Badge></td>
                    <td className="py-2 px-2 text-emerald-600 font-medium">{formatFileSize(img.webpSize)}</td>
                    <td className="py-2 px-2"><Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs">-{img.webpCompressionRatio?.toFixed(1)}%</Badge></td>
                    <td className="py-2 px-2 text-gray-600">{img.psnrWebp?.toFixed(1)} dB</td>
                    <td className="py-2 px-2 text-gray-500">{img.loadTime} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Analysis summary */}
          <Card className="mt-6 p-6 rounded-2xl border-0 bg-gradient-to-r from-purple-50 to-pink-50">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Analysis & Evaluation</h3>
            <div className="grid gap-4 md:grid-cols-2 text-sm">
              <div>
                <h4 className="font-medium mb-2 text-gray-700">Compression Efficiency</h4>
                <ul className="space-y-1 text-gray-600">
                  <li>WebP saves {((stats?.avgWebpSavings || 0) - (stats?.avgJpegSavings || 0)).toFixed(1)}% more than JPEG</li>
                  <li>Average PSNR: {(stats?.avgPsnr ?? 0).toFixed(1)} dB</li>
                  <li>Optimized for web delivery</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-2 text-gray-700">Delivery Performance</h4>
                <ul className="space-y-1 text-gray-600">
                  <li>Progressive loading via IntersectionObserver</li>
                  <li>Thumbnail → Full resolution on demand</li>
                  <li>HTTP streaming via Spring Boot Resource API</li>
                </ul>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
