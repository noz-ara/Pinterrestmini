import { Outlet } from 'react-router';
import { Header } from './components/Header';
import { Toaster } from './components/ui/sonner';

export function Root() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main>
        <Outlet />
      </main>
      <footer className="mt-16 border-t bg-white py-6">
        <div className="container mx-auto px-4 text-center text-xs text-gray-400 space-y-1">
          <p>
            <span className="font-semibold text-gray-600">MultimediaPin</span>
            {' '}— Hệ thống quản lý & xử lý ảnh đa phương tiện
          </p>
          <p>Pipeline: Upload → Sampling → Quantization → Compression (JPEG/WebP) → Storage → Delivery</p>
          <p className="text-gray-300">React 18 + Vite + Spring Boot 3 + H2 + Thumbnailator</p>
        </div>
      </footer>
      <Toaster richColors position="bottom-right" />
    </div>
  );
}
