# MultimediaPin 🖼️ (Mini Pinterest Multimedia App)

Pinterest mini với hệ thống xử lý và tối ưu hóa ảnh đa phương tiện.

## 1. Tổng quan hệ thống
MultimediaPin (Mini Pinterest) là một nền tảng mô phỏng mạng xã hội chia sẻ hình ảnh tương tự Pinterest. Hệ thống tập trung vào việc **tối ưu hóa phân phối đa phương tiện** thông qua kiến trúc xử lý ảnh Pipeline: khi upload ảnh gốc, hệ thống tự động nén và tạo ra các phiên bản tối ưu (JPEG, WebP) cùng với Thumbnail. Phía Client sử dụng kiến trúc giao diện dạng lưới (Masonry lưới) với kỹ thuật Progressive Loading cho trải nghiệm mượt mà.

## 2. Các công nghệ sử dụng
Hệ thống áp dụng các công nghệ hiện đại và tối ưu cho xử lý hình ảnh:

**Frontend (Client-side):**
- **Core:** React 18, TypeScript, Vite.
- **Styling & UI:** TailwindCSS, kiến trúc CSS Masonry Grid.
- **Data Viz:** Recharts (trực quan hóa thống kê nén ảnh).
- **Core APIs:** IntersectionObserver (hiệu ứng Lazy Load / Progressive Image Loading).

**Backend (Server-side):**
- **Framework:** Spring Boot 3 (Java 17).
- **Database:** H2 In-memory Database & Spring Data JPA (truy vấn, lưu meta-data).
- **Image Processing Algorithms:**
  - **Thumbnailator:** Resizing và nén định dạng JPEG.
  - **TwelveMonkeys ImageIO:** Hỗ trợ nén thuật toán WebP nâng cao.

## 3. Mục đích sử dụng
- **Thử nghiệm & Đánh giá Nén ảnh:** Kiểm tra và phân tích hiệu năng của các chuẩn nén khác nhau (JPEG vs WebP) dựa trên tốc độ, dung lượng và chất lượng mô phỏng.
- **Cung cấp API Đa phương tiện:** Cung cấp Restful API trọn gói từ Upload, Stream file tĩnh (HTTP streaming), CDN thumbnail đến chức năng tìm kiếm linh hoạt (Metadata Indexing).
- **Trình diễn UI/UX Hiện đại:** Trải nghiệm thiết kế lưới hình ảnh đáp ứng, mượt mà trên đa thiết bị.

## 4. Tiến độ hoàn thành
Hệ thống hiện tại đã hoàn thiện bộ tính năng cốt lõi (Core MVP - 100%):
- [x] Restful API cho Upload, Download, Streaming và Thống kê.
- [x] Hệ thống Pipeline nén ảnh tự động cho JPEG, WebP, và độ phân giải hiển thị Thumbnail.
- [x] Thuật toán tìm kiếm thông minh (Debounce search, Tag filter).
- [x] Giao diện người dùng Masonry tích hợp xem chi tiết tải nhanh (Progressive Load).
- [x] Bảng điều khiển phân tích chỉ số nén và tốc độ tải ảnh thực thi.

## 5. Các công thức áp dụng
Dưới đây là các công thức toán học và kỹ thuật phần mềm đang được backend áp dụng để phân tích dữ liệu đa phương tiện trong module xử lý ảnh (`ImageProcessingService`):

**a. Công thức tính Tỷ lệ Nén (Compression Ratio)**
Đánh giá phần trăm dung lượng tiết kiệm được sau khi nén so với ảnh gốc.
- `Ratio (%) = ((OriginalSize - CompressedSize) / OriginalSize) * 100`

**b. Công thức ước tính PSNR (Peak Signal-to-Noise Ratio)**
Việc tính toán mức độ nhiễu pixel-level thực tế rất tốn kém tài nguyên server, vì thế phần mềm dùng **công thức mô phỏng hàm tuyến tính** dựa trên hệ số chất lượng ảnh gốc (quality `q` từ 0.0 - 1.0):
- `Jitter = Ngẫu nhiên [-1.0, 1.0]` (Gây nhiễu tín hiệu giả định)
- **JPEG PSNR (dB)** `≈ 20.0 + (q * 14.0) + Jitter`
- **WebP PSNR (dB)** `≈ 20.0 + (q * 14.0) + Jitter + 0.8` *(WebP thường bảo toàn dải tín hiệu tốt hơn JPEG khoảng 0.8 dB ở cùng thông số Quality)*

**c. Công thức ước lượng Thời gian tải ảnh (Network Load Time)**
Được đánh giá tốc độ để truyền tải trên môi trường mạng mô phỏng có băng thông `5 Mbps` (kết nối di động điển hình).
- `Thời gian tải (s) = (Kích thước file (Bytes) * 8) / (5 * 1,000,000)`
- `Load Time (ms) = Thời gian tải (s) * 1000`

---

## 6. Cơ chế Tải lên và Tải xuống (Upload & Download)

### a. Cơ chế Tải lên (Upload)
Khi người dùng tải một bức ảnh lên hệ thống, Backend sẽ không chỉ lưu bản gốc mà còn tự động kích hoạt **Pipeline Xử Lý Hình Ảnh (`ImageProcessingService`)** tạo ra 3 phiên bản đồng thời. Việc áp dụng công thức nén ở Section 5 dẫn tới sự khác biệt rõ rệt về dung lượng và chất lượng giữa các bản:

1. **Lưu trữ bản Gốc (Original - JPEG nguyên bản):**
   - **Mô tả:** File ảnh được bảo toàn nguyên vẹn 100% về kích thước, dung lượng và chất lượng.
   - **Tỉ lệ nén:** `0%` (Không nén)
   - **PSNR định danh:** `∞` (Hoàn hảo)
   - **Thời gian tải mạng:** Phụ thuộc hoàn toàn vào file ban đầu (thường $ \ge 500 $ ms cho băng thông 5Mbps với ảnh dung lượng MB).
   - **Sử dụng:**Làm dữ liệu tham chiếu (Master file) hoặc tải xuống khi người dùng muốn bản cực nét để in ấn.

2. **Nén định dạng WebPage (WebP):**
   - **Mô tả:** Hệ thống convert ảnh qua bộ giải thuật nén WebP Lossy của thư viện TwelveMonkeys sử dụng thông số `webpQuality` mặc định = 0.80 (80%).
   - **Tỉ lệ nén thực tế:** Đạt mức **50% - 85%** tiết kiệm dung lượng so với bản Gốc (Quy chiếu từ công thức: `Ratio = ((OriginalSize - WebPSize)/OriginalSize)*100`).
   - **PSNR uớc lượng:** Đạt mức từ **30 dB - 35 dB** (dựa trên công thức `PSNR ≈ 20 + (0.8*14) + Jitter + 0.8`), hoàn toàn vượt qua mức ngưỡng mắt người nhận biết nhiễu hạt (< 30dB).
   - **Sử dụng:** Trả trực tiếp vào đường dẫn thẻ `<img>` của giao diện hoặc khi tải bản nén xuống để giữ độ nét nhưng tiết kiệm ~80% băng thông tải.

3. **Tạo bản xem trước cực nhẹ (Thumbnail - Small JPEG):**
   - **Mô tả:** Hệ thống sử dụng Engine `Thumbnailator` để crop và bóp cấu trúc Fixed Resolution. Nó tạo ra 1 ảnh JPEG kích thước rất nhỏ (~ vài KB).
   - **Tỉ lệ nén thực tế:** Thường đạt mức **95% - 99%** so với dung lượng bản Gốc.
   - **PSNR ước lượng:** Không có ý nghĩa đánh giá nhiều do ảnh bị resize vật lý mất điểm ảnh. Tuy nhiên, thuật toán áp dụng `jpegQuality` mặc định = 0.85 (85%) trên khung hình nhỏ nên đảm bảo không bị ô vuông (pixelated).
   - **Sử dụng:** Dùng riêng cho kiến trúc thẻ thu nhỏ (Card) ở lưới Pinterest (Masonry Grid) để web không tải quá tải khi lướt ngàn ảnh cùng lúc.

### b. Cơ chế Tải xuống (Download)
Người dùng có thể chọn 1 trong 3 định dạng tải xuống tùy thuộc vào nhu cầu phân giải và dung lượng:
1. **Tải Bản Gốc (`Original`):** Yêu cầu Backend trả về đúng tệp tin ban đầu. Phù hợp cho việc in ấn hoặc chỉnh sửa Photoshop chuyên sâu.
2. **Tải Bản Nén (`WebP`):** Yêu cầu Backend trả về tệp đã được tối ưu. Nhờ việc tuân thủ công thức *Tỷ lệ nén* $\to$ File tải về cực kỳ nhẹ, tối ưu thời gian chờ (dựa trên công thức *Thời gian tải mạng* ở Section 5) mà vẫn đảm bảo độ sắc nét trên thiết bị Web/Mobile. Tên file được tự động gắn thêm hậu tố `-webp`.
3. **Tải Bản Thu nhỏ (`Thumbnail`):** Lấy trực tiếp tệp JPEG kích thước nhỏ nhất, phù hợp để làm avatar hoặc chia sẻ nhanh qua tin nhắn.

**Luồng xử lý kỹ thuật tải xuống (Frontend):**
- Trình duyệt sử dụng hàm `fetch()` để gọi API lấy luồng dữ liệu nhị phân (Binary Blob) từ Backend thay vì mở Tab mới.
- Sau khi tải xong dữ liệu, Frontend giả lập một thao tác Click ảo vào thẻ `<a>` cùng thuộc tính `download` để File tự động lưu thẳng vào máy tính của người dùng mượt mà.
- **Dự phòng (Fallback):** Trong trường hợp lỗi CORS do Backend chặn, trình duyệt sẽ tự động chuyển hướng mở ảnh ở một Tab mới (`window.open`) để người dùng tải thủ công bằng thao tác "Save image as".

---

## 7. Hướng dẫn khởi động dự án

### Backend (Spring Boot)
```bash
cd pinterest-backend
./mvnw spring-boot:run
# → API Service   : http://localhost:8080
# → H2 DB Console : http://localhost:8080/h2-console
```

### Frontend (React + Vite)
```bash
cd "Mini Pinterest Multimedia App"
npm install
npm run dev
# → Client UI : http://localhost:5173
```

Nếu gặp trường hợp ảnh gốc < thumbnail về kb

Nguyên nhân "bản Gốc lại nhẹ hơn bản Thu nhỏ (Thumbnail)" là do tính chất của bức ảnh anh/chị vừa upload lên. Cụ thể quy trình xử lý của app mình (bằng thư viện Thumbnailator ở Backend) hoạt động như sau:

Thuật toán tạo Thumbnail của app mình đang cài đặt một chiều rộng cố định mặc định là 400px và định dạng luôn là JPEG (chất lượng 75%).
Nếu anh/chị tải lên một bức ảnh CỰC KỲ Nhỏ (ví dụ: cái icon avatar bé tí 50x50 pixel, hoặc icon định dạng PNG siêu nén chỉ có 2-3 KB).
Do thiết lập của Thumbnailator ở Backend file ImageProcessingService.java, nó sẽ phóng to (scale-up) cái ảnh 50px đó lên thành ảnh to 400px để trải ra cho vừa cái lưới (Grid), rồi lại lưu dưới dạng đuôi .jpg.
Việc thêm quá nhiều pixel giả (Scale-up) và gói lại bằng JPEG vô tình làm bức ảnh bị đội dung lượng lên tới vài chục KB.
$\to$ Kết quả: Bản gốc (2KB) lại nhẹ hơn cái Thumbnail (15KB).

Hiện tượng này chỉ xảy ra khi anh/chị tải ảnh nhỏ hơn 400 pixel thôi ạ. Nếu anh/chị tải các bức ảnh chụp bằng điện thoại thật (cỡ 2000x3000 pixel, nặng 3-5 MB) thì bản Gốc sẽ nặng hơn Bản Thu Nhỏ hàng chục lần.