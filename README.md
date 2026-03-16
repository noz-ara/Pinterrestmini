# MultimediaPin 🖼️ — Mini Pinterest Multimedia App

Nền tảng chia sẻ ảnh kiểu Pinterest với **pipeline xử lý ảnh khép kín** (JPEG · WebP · Thumbnail), tích hợp phân tích chất lượng nén (PSNR, Compression Ratio) và tải xuống đa định dạng.

---

## 1. Tổng quan hệ thống

MultimediaPin là hệ thống demo minh họa **Multimedia Processing Pipeline** toàn diện từ lúc người dùng tải ảnh lên cho đến khi ảnh được phân phối tới trình duyệt hoặc tải xuống thiết bị. Mỗi ảnh được xử lý thành **4 phiên bản tự động**: bản gốc, nén JPEG, nén WebP, và thumbnail.

---

## 2. Sơ đồ luồng hoạt động tổng quan

```mermaid
flowchart TD
    subgraph CLIENT["🌐 Frontend (React + Vite)"]
        A([Người dùng chọn file]) --> B[Upload Form\ntiêu đề · tags · quality sliders]
        B --> C[POST /api/images/upload\nMultipart Form Data]
    end

    subgraph BACKEND["⚙️ Backend (Spring Boot 3)"]
        C --> D[ImageController\nvalidate MIME type]
        D --> E[ImageService\norchestrator]
        E --> F[[ImageProcessingService\nProcessing Pipeline]]

        subgraph PIPELINE["🔄 Image Processing Pipeline"]
            F --> G1[1️⃣ Đọc ảnh gốc\nImageIO.read → BufferedImage]
            G1 --> G2[2️⃣ Lưu bản Gốc\nuuid_original.ext]
            G2 --> G3[3️⃣ Nén JPEG\nThumbnailator · quality=0.85]
            G3 --> G4[4️⃣ Nén WebP\nScrimage WebpWriter · quality=0.80]
            G4 --> G5[5️⃣ Tạo Thumbnail\nThumbnailator · 400px · quality=0.75]
            G5 --> G6[6️⃣ Tính PSNR & Load Time\nSimulated formula]
        end

        F --> H[Lưu metadata vào H2 DB\nImageEntity]
        H --> I[Trả về ImageDto\n+ 4 URL file tĩnh]
    end

    I --> J[Frontend nhận kết quả\nhiển thị pipeline & compression stats]
    J --> K([Người dùng xem Gallery\nMasonry Grid])

    subgraph STORAGE["💾 File Storage"]
        G2 -.->|saves| S1[(uuid_original.jpg)]
        G3 -.->|saves| S2[(uuid_compressed.jpg)]
        G4 -.->|saves| S3[(uuid_compressed.webp)]
        G5 -.->|saves| S4[(uuid_thumbnail.jpg)]
    end

    subgraph SERVE["📤 File Serving"]
        S1 & S2 & S3 & S4 --> SRV[Spring Resource Handler\n/files/** → ./uploads/]
        SRV --> CDN[Browser nhận file\nContent-Type tự động]
    end
```

---

## 3. Luồng Tải lên (Upload) — Chi tiết

```mermaid
sequenceDiagram
    actor User as 👤 Người dùng
    participant FE as React Frontend
    participant BE as Spring Boot API
    participant PS as ImageProcessingService
    participant FS as File System (./uploads)
    participant DB as H2 Database

    User->>FE: Chọn file + nhập title/tags/quality
    FE->>FE: Tạo FormData (file, title, tags, jpegQ, webpQ)
    FE->>BE: POST /api/images/upload (multipart)
    BE->>BE: Validate MIME type (phải là image/*)

    BE->>PS: processImage(file, jpegQ, webpQ)
    PS->>PS: ImageIO.read() → BufferedImage
    PS->>FS: Lưu bản Gốc (uuid_original.ext)

    par JPEG Compression
        PS->>PS: Thumbnailator.of(image).outputFormat("JPEG").outputQuality(0.85)
        PS->>FS: Lưu uuid_compressed.jpg
    and WebP Compression
        PS->>PS: ImmutableImage.fromAwt(image).output(WebpWriter.withQ(80))
        PS->>FS: Lưu uuid_compressed.webp
    and Thumbnail
        PS->>PS: Thumbnailator.of(image).width(400).outputQuality(0.75)
        PS->>FS: Lưu uuid_thumbnail.jpg
    end

    PS->>PS: Tính jpegSize, webpSize, PSNR, LoadTime
    PS-->>BE: ProcessingResult (4 path + metrics)

    BE->>DB: Lưu ImageEntity (metadata + paths)
    DB-->>BE: ImageEntity (id, uploadedAt)
    BE->>BE: Map Entity → ImageDto (4 URL đầy đủ)
    BE-->>FE: 201 Created + ImageDto JSON
    FE-->>User: Hiển thị Compression Results\n(pipeline steps, size bars, PSNR badges)
```

---

## 4. Luồng Tải xuống (Download) — Chi tiết

```mermaid
sequenceDiagram
    actor User as 👤 Người dùng
    participant FE as React Frontend
    participant BE as Spring Boot API
    participant FS as File System

    User->>FE: Mở ảnh → Click "Tải về" → Chọn loại\n(Bản gốc / WebP / Thumbnail)

    Note over FE: downloadImageFile(url, filename)

    FE->>BE: GET /files/uuid_xxx.{ext}\n(fetch() với no-store cache policy)
    BE->>FS: ResourceHandler đọc file tương ứng
    FS-->>BE: Binary bytes
    BE-->>FE: 200 OK + binary stream\n(Content-Type: image/jpeg | image/webp)

    FE->>FE: response.blob() → Blob object
    FE->>FE: URL.createObjectURL(blob)
    FE->>FE: <a href=blobUrl download="filename"> .click()
    Note over FE: File tự động lưu vào máy

    alt CORS error / Network error
        FE->>FE: window.open(url, '_blank')
        Note over FE: Fallback: mở tab mới,\nngười dùng lưu thủ công
    end
```

### Tên file khi tải về

| Loại | URL file | Tên lưu về |
|------|----------|------------|
| Bản gốc | `uuid_original.jpg` | `filename.jpg` |
| WebP | `uuid_compressed.webp` | `filename-webp.webp` |
| Thumbnail | `uuid_thumbnail.jpg` | `filename-thumb.jpg` |

---

## 5. Xử lý ảnh — Các thuật toán áp dụng

### 5.1 JPEG Compression (Thumbnailator)

**Thư viện:** `net.coobird:thumbnailator:0.4.20`

**Đoạn code xử lý (Spring Boot - `ImageProcessingService.java`):**
```java
String jpegFilename = uuid + "_compressed.jpg";
Path jpegPath = uploadPath.resolve(jpegFilename);
Thumbnails.of(original)
        .size(result.width, result.height)
        .outputFormat("JPEG")
        .outputQuality(jq) // Vd: 0.85
        .toFile(jpegPath.toFile());
```

- Dùng `javax.imageio.ImageWriter` với encoder JPEG tích hợp JVM.
- Thuật toán nén mất dữ liệu (Lossy) theo chuẩn **DCT — Discrete Cosine Transform**:
  1. Chia ảnh thành các block 8×8 pixel
  2. Áp dụng DCT biến đổi giá trị màu sang miền tần số
  3. Lượng hóa (Quantization) — loại bỏ tần số cao theo ma trận Quality Factor
  4. Mã hóa Huffman để giảm dung lượng cuối
- `outputQuality(0.85)` = 85% chất lượng → tiết kiệm ~50–70% so với gốc PNG

### 5.2 WebP Compression (Scrimage + cwebp)

**Thư viện:** `com.sksamuel.scrimage:scrimage-webp:4.1.3`

**Đoạn code xử lý (Spring Boot - `ImageProcessingService.java`):**
```java
int q = Math.round(quality * 100); // Vd: 80
ImmutableImage.fromAwt(image)
        .output(WebpWriter.DEFAULT.withQ(q), output);
```

- Đóng gói sẵn binary `cwebp` (Google's WebP encoder) cho Windows/Linux/macOS.
- Encoder sử dụng thuật toán **VP8 Lossy**:
  1. Prediction coding — dự đoán giá trị pixel từ các block lân cận
  2. Biến đổi DCT trên residual (phần dư sau prediction)
  3. Arithmetic coding (hiệu quả hơn Huffman ~5–10%)
- Kết quả: **cùng chất lượng nhưng nhỏ hơn JPEG 25–35%**
- `withQ(80)` = quality 80/100

### 5.3 Thumbnail (Thumbnailator)

**Đoạn code xử lý (Spring Boot - `ImageProcessingService.java`):**
```java
String thumbFilename = uuid + "_thumbnail.jpg";
Path thumbPath = uploadPath.resolve(thumbFilename);
Thumbnails.of(original)
        .width(thumbnailWidth) // Mặc định: 400
        .outputFormat("JPEG")
        .outputQuality(0.75)
        .toFile(thumbPath.toFile());
```

- Scale down ảnh về chiều rộng tối đa **400px** (giữ tỉ lệ).
- Dùng thuật toán **bilinear interpolation** khi thu nhỏ để tránh aliasing.
- Lưu dạng JPEG quality 75% → kích thước thường 5–40 KB.

### 5.4 Công thức đánh giá

**Đoạn code mô phỏng chỉ số (Spring Boot - `ImageProcessingService.java`):**
```java
private double simulatePsnr(double quality) {
    double jitter = (Math.random() * 2.0) - 1.0; // ±1 dB
    double psnr = 20.0 + quality * 14.0 + jitter;
    return Math.round(psnr * 10.0) / 10.0;
}

private int estimateLoadTime(long fileSizeBytes) {
    double mbps = 5.0; // 5 Mbps (typical mobile)
    double seconds = (fileSizeBytes * 8.0) / (mbps * 1_000_000);
    return (int) (seconds * 1000);
}
```

**Compression Ratio (%):**
```
Ratio = ((OriginalSize - CompressedSize) / OriginalSize) × 100
```

**PSNR ước lượng (dB)** — simulated (tính PSNR thật cần pixel-level comparison):
```
PSNR_JPEG ≈ 20.0 + (quality × 14.0) + Jitter     Jitter ∈ [-1.0, 1.0]
PSNR_WebP ≈ 20.0 + (quality × 14.0) + Jitter + 0.8
```
> Giá trị PSNR > 30 dB được coi là chất lượng tốt với mắt người.

**Load Time ước lượng (mô phỏng băng thông 5 Mbps):**
```
LoadTime(ms) = (fileSize_bytes × 8) / (5 × 1,000,000) × 1000
```

---

## 6. So sánh 3 phiên bản ảnh — Ưng dụng từng loại

### 6.1 Bảng so sánh tổng quan

| Tiêu chí | 🖼️ Bản Gốc (Original) | 🌐 Bản WebP | 🔍 Thumbnail |
|----------|----------------------|------------|-------------|
| **Định dạng** | JPG / PNG / GIF (nguyên bản) | `.webp` (VP8 Lossy) | `.jpg` (JPEG Lossy) |
| **Kích thước** | 100% (gốc) | ~15–50% kích thước gốc | ~1–5% kích thước gốc |
| **Độ phân giải** | Nguyên gốc (vd: 4000×3000) | Nguyên gốc (giữ nguyên dimensions) | Tối đa 400px chiều rộng |
| **Chất lượng** | ∞ PSNR (hoàn hảo) | ~31–33 dB PSNR (mắt người không phân biệt) | ~31 dB PSNR trên khung nhỏ |
| **Dung lượng điển hình** | 2–10 MB | 300 KB – 2 MB | 5–40 KB |
| **Tốc độ load (5 Mbps)** | 3.2–16 giây | 0.5–3.2 giây | < 0.1 giây |
| **Thuật toán nén** | Không nén / PNG lossless | VP8 (Lossy) + Arithmetic Coding | DCT + Huffman (JPEG, quality 75%) |
| **Hỗ trợ trình duyệt** | Tất cả | Chrome, Firefox, Edge, Safari 14+ | Tất cả |
| **Mục đích sử dụng** | In ấn · lưu trữ gốc · edit ảnh | Hiển thị web · tải nhanh · chia sẻ | Card gallery · lazy-load · avatar |

---

### 6.2 Khi nào dùng loại nào?

```mermaid
flowchart LR
    N([Bạn cần ảnh để làm gì?])

    N -->|In ấn / Photoshop\n/ Lưu trữ lâu dài| O[🖼️ Bản Gốc\nOriginal]
    N -->|Đăng web / Mạng xã hội\n/ Gửi qua email / App mobile| W[🌐 Bản WebP\nNhỏ hơn 50-85%]
    N -->|Avatar / Xem trước nhanh\n/ Tải hàng loạt ảnh| T[🔍 Thumbnail\nCực nhẹ < 40KB]

    O:::orig
    W:::webp
    T:::thumb

    classDef orig fill:#fef3c7,stroke:#d97706,color:#92400e
    classDef webp fill:#d1fae5,stroke:#059669,color:#065f46
    classDef thumb fill:#e0e7ff,stroke:#4f46e5,color:#3730a3
```

### 6.3 Phân tích chi tiết từng phiên bản

#### 🖼️ Bản Gốc (Original)

**Ưu điểm:**
- Không mất bất kỳ thông tin pixel nào — chất lượng tuyệt đối
- Phù hợp làm nguồn chỉnh sửa sau (Photoshop, Lightroom)
- Giữ nguyên metadata EXIF (GPS, camera info, ngày chụp)

**Nhược điểm:**
- Dung lượng lớn (2–10 MB) → load chậm trên mobile
- Tốn băng thông CDN nếu phân phối qua web
- Không tối ưu cho hiển thị màn hình (monitor chỉ cần 72–144 DPI)

**Use case điển hình:** In poster A0 · Lưu trữ ảnh cưới · Source file thiết kế

---

#### 🌐 Bản WebP

**Ưu điểm:**
- Cùng kích thước ảnh (dimensions) với gốc, nhưng nhỏ hơn **25–50%** so với JPEG tương đương
- Hỗ trợ **transparency** (alpha channel) như PNG nhưng nhỏ hơn nhiều
- Được tất cả trình duyệt hiện đại hỗ trợ native (không cần plugin)
- PSNR ~31–33 dB → mắt người **không thể phân biệt** với bản gốc ở khoảng cách bình thường

**Nhược điểm:**
- Một số phần mềm cũ (Photoshop < 2021, Paint Windows cũ) không mở được trực tiếp
- Encode chậm hơn JPEG (cwebp cần nhiều CPU hơn)
- Không phù hợp cho in ấn chuyên nghiệp

**Use case điển hình:** Ảnh trên website · App mobile · Gửi qua Zalo/Messenger · E-commerce product photo

---

#### 🔍 Thumbnail

**Ưu điểm:**
- Cực nhỏ (5–40 KB) → load gần như **tức thì**, thậm chí trên 3G
- Cho phép gallery hiển thị **hàng trăm ảnh** cùng lúc mà không lag
- Tiêu tốn rất ít RAM trình duyệt khi render

**Nhược điểm:**
- Mất chi tiết do giảm kích thước vật lý (downscale)
- Chỉ phù hợp xem ở kích thước nhỏ (card, avatar < 200px)
- Không dùng được cho in ấn hay phóng to màn hình full
- Scale-up ảnh < 400px gốc gây tăng dung lượng (xem mục 10)

**Use case điển hình:** Card ảnh Pinterest-style · Avatar mạng xã hội · Ảnh xem trước khi tải lớn

---

## 7. Tính năng phần mềm

### 7.1 Tổng hợp tính năng

| # | Tính năng | Mô tả |
|---|-----------|-------|
| 1 | 📤 **Upload đa định dạng** | Hỗ trợ JPG, PNG, GIF, WebP (tối đa 50 MB). Drag & drop hoặc click chọn file |
| 2 | ⚙️ **Pipeline tự động** | Mỗi ảnh tạo 4 phiên bản ngay khi upload: gốc, JPEG, WebP, Thumbnail |
| 3 | 🎛️ **Tuỳ chỉnh chất lượng nén** | Slider điều chỉnh JPEG quality (10–100%) và WebP quality (10–100%) trước khi upload |
| 4 | 📊 **Phân tích compression** | Hiển thị size, compression ratio, PSNR ước lượng cho từng phiên bản sau upload |
| 5 | 🖼️ **Gallery Masonry** | Giao diện lưới kiểu Pinterest, tự động điều chỉnh số cột theo màn hình |
| 6 | ♾️ **Infinite scroll** | Phân trang tự động bằng IntersectionObserver, load thêm khi cuộn đến cuối |
| 7 | 🔍 **Tìm kiếm toàn văn** | Tìm theo title, tags, filename, description với debounce tránh gọi API liên tục |
| 8 | 👁️ **Xem chi tiết ảnh** | Dialog popup hiển thị ảnh full-size, thông số kỹ thuật, tất cả phiên bản nén |
| 9 | ⬇️ **Tải xuống 3 định dạng** | Dropdown chọn tải Bản Gốc / WebP / Thumbnail với tên file tự động |
| 10 | 🗑️ **Xóa ảnh** | Xóa ảnh khỏi DB (file vật lý trên disk) |
| 11 | 📈 **Stats Dashboard** | Thống kê tổng số ảnh, WebP savings trung bình, PSNR trung bình toàn bộ thư viện |
| 12 | 🔄 **Auto-refresh Gallery** | Gallery tự fetch lại data khi quay về từ trang Upload (không cần reload trang) |
| 13 | 🏷️ **Metadata đầy đủ** | Lưu title, description, tags, kích thước, format, ngày upload vào DB |
| 14 | 📱 **Responsive design** | Giao diện thích ứng từ mobile (1 cột) đến desktop (4 cột) |

### 7.2 Giao diện các trang

```mermaid
flowchart LR
    H[🏠 Gallery\nMasonry Grid\nStats · Infinite Scroll\nSearch · Delete · Download]
    U[📤 Upload\nDrag & Drop\nQuality Sliders\nPipeline Visualization\nCompression Results]
    S[🔍 Tìm kiếm\nReal-time Search\nDebounce 300ms\nPagination]
    C[📊 So sánh\nComparison View]

    NAV[Navigation Header]
    NAV --> H
    NAV --> U
    NAV --> S
    NAV --> C
```

### 7.3 RESTful API Endpoints

| Method | Endpoint | Chức năng |
|--------|----------|----------|
| `POST` | `/api/images/upload` | Upload + xử lý ảnh, trả ImageDto |
| `GET` | `/api/images?page=0&size=20` | Danh sách ảnh phân trang (mới nhất trước) |
| `GET` | `/api/images/{id}` | Chi tiết 1 ảnh theo ID |
| `GET` | `/api/images/search?q=keyword` | Tìm kiếm toàn văn |
| `GET` | `/api/images/stats` | Thống kê tổng hợp (count, avg savings, avg PSNR) |
| `DELETE` | `/api/images/{id}` | Xóa ảnh |
| `GET` | `/files/{filename}` | Phục vụ file tĩnh (ảnh gốc/WebP/thumbnail) |

---

## 8. Ưu & Nhược điểm hệ thống

### ✅ Ưu điểm

| Điểm mạnh | Chi tiết |
|-----------|----------|
| **Pipeline tự động** | Upload 1 lần → tạo 4 phiên bản tối ưu hoàn toàn tự động |
| **Tiết kiệm băng thông** | WebP giảm 50–85% dung lượng so với ảnh gốc |
| **Hiệu suất Gallery** | Thumbnail chỉ 5–40 KB → load cả ngàn ảnh không lag |
| **Tải xuống linh hoạt** | Người dùng chọn được định dạng phù hợp nhu cầu |
| **Không phụ thuộc Cloud** | Lưu file cục bộ, chạy hoàn toàn offline |
| **Zero-config WebP** | Scrimage tự extract `cwebp` binary, không cần cài thêm |
| **Infinite scroll** | IntersectionObserver lazy-load phân trang tự động |
| **Tìm kiếm toàn văn** | Search theo title · tags · filename · description |

### ❌ Nhược điểm / Giới hạn

| Hạn chế | Chi tiết | Hướng cải thiện |
|---------|---------|-----------------|
| **PSNR là ước lượng** | Không tính pixel-level thật (tốn CPU) | Tích hợp thư viện SSIM/PSNR thật |
| **Lưu trữ cục bộ** | File mất khi xóa thư mục `./uploads` | Tích hợp S3 / Cloudinary |
| **H2 In-memory** | DB mất dữ liệu khi restart (dùng file mode) | Chuyển sang PostgreSQL |
| **Không resize ảnh quá nhỏ** | Thumbnail scale-up ảnh < 400px làm tăng dung lượng | Chỉ scale-down, không scale-up |
| **Xử lý tuần tự** | JPEG/WebP/Thumb tạo lần lượt | Dùng `CompletableFuture` parallel |
| **Không xác thực người dùng** | Không có login/auth | Thêm Spring Security + JWT |
| **Max 50 MB/ảnh** | Giới hạn Spring multipart | Tăng hoặc dùng streaming upload |

---

## 9. Công nghệ sử dụng

**Frontend:**
- React 18 + TypeScript + Vite
- TailwindCSS, Radix UI, shadcn/ui
- React Router v7, Sonner (toast), Lucide icons
- `react-responsive-masonry` (Pinterest-style grid)

**Backend:**
- Spring Boot 3.2 (Java 17)
- Spring Data JPA + H2 Database (file mode)
- `Thumbnailator 0.4.20` — JPEG compression & thumbnail
- `Scrimage 4.1.3` — WebP encoding (bundles cwebp binary)
- Spring MVC Resource Handler — static file serving

---

## 10. Khởi động dự án

### Backend
```bash
cd pinterest-backend
.\mvnw spring-boot:run
# API     → http://localhost:8080
# H2 DB   → http://localhost:8080/h2-console
```

### Frontend
```bash
cd "Mini Pinterest Multimedia App"
yarn install
yarn dev
# UI → http://localhost:5173
```

---

## 11. Cấu trúc thư mục uploads

Sau khi upload ảnh, thư mục `pinterest-backend/uploads/` chứa:

```
uploads/
├── {uuid}_original.jpg        ← Bản gốc (nguyên vẹn)
├── {uuid}_compressed.jpg      ← Nén JPEG 85%
├── {uuid}_compressed.webp     ← Nén WebP 80% (VP8)
└── {uuid}_thumbnail.jpg       ← Thumbnail 400px JPEG 75%
```

Tất cả phục vụ qua endpoint: `GET http://localhost:8080/files/{filename}`

---

## 12. Lưu ý kỹ thuật

> **Tại sao bản gốc có thể nhỏ hơn thumbnail?**
>
> Nếu upload ảnh rất nhỏ (< 400px, ví dụ: icon 50×50), Thumbnailator phải **scale-up** lên 400px rồi lưu JPEG — làm tăng dung lượng. Hiện tượng này chỉ xảy ra với ảnh nhỏ hơn 400px. Ảnh điện thoại thông thường (2000×3000px) sẽ luôn cho bản gốc nặng hơn thumbnail.

> **WebP 94.8% savings trên Gallery stats?**
>
> Con số tiết kiệm cao là do bộ ảnh demo nhỏ (icon, ảnh nén sẵn). Với ảnh chụp đời thực (JPEG gốc từ máy ảnh), mức tiết kiệm thực tế của WebP so với gốc vào khoảng 25–50%.