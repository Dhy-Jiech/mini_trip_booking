# Tài liệu đặc tả yêu cầu phần mềm (SRS)

## Hệ thống Mini Trip Booking

**Phiên bản:** 1.0  
**Ngày:** 11/12/2026  
**Nguồn yêu cầu:** Project Test – SOCGO Technical Recruitment  
**Tác giả:** Nguyễn Văn Đức

## 1. Giới thiệu

### 1.1 Mục đích

Tài liệu này mô tả đầy đủ yêu cầu chức năng và phi chức năng của hệ thống **Mini Trip Booking** – phiên bản thu nhỏ của hệ thống đặt ghế xe, cho phép xem chuyến, đặt ghế và hủy đơn. Tài liệu là cơ sở cho thiết kế, lập trình, kiểm thử và demo.

### 1.2 Phạm vi

Hệ thống gồm:

- **Backend:** RESTful API viết bằng **Node.js thuần** (module `http` có sẵn, không dùng framework như Express); định tuyến, đọc JSON và xử lý lỗi được tự viết.
- **Cơ sở dữ liệu:** SQLite (một tệp `.db` cục bộ), truy cập qua thư viện `better-sqlite3` hoặc module `node:sqlite` có sẵn.
- **Frontend:** React, gồm danh sách chuyến, form đặt ghế, danh sách đơn và nút hủy; gọi API bằng `fetch`.

**Ngoài phạm vi:** đăng nhập, bản đồ, thanh toán, WebSocket, deploy, giao diện responsive hoàn chỉnh. Dữ liệu được lưu bền trong SQLite nên vẫn còn sau khi tải lại trang (F5) hoặc khởi động lại server.

### 1.3 Định nghĩa và viết tắt

| Thuật ngữ | Ý nghĩa |
| :--- | :--- |
| Ride (chuyến) | Một chuyến xe có mã, tuyến, số ghế trống, giá mỗi ghế |
| Booking (đơn) | Một lần đặt ghế của khách cho một chuyến |
| BOOKED | Trạng thái đơn đang có hiệu lực |
| CANCELLED | Trạng thái đơn đã hủy |
| FR | Functional Requirement – yêu cầu chức năng |
| NFR | Non-Functional Requirement – yêu cầu phi chức năng |
| BR | Business Rule – quy tắc nghiệp vụ |

### 1.4 Tài liệu tham chiếu

- Đề Project Test | Mini Trip Booking (SOCGO – Technical Recruitment).
- IEEE 830 – Khuyến nghị thực hành cho đặc tả yêu cầu phần mềm.

## 2. Mô tả tổng quan

### 2.1 Bối cảnh sản phẩm

Hệ thống độc lập, chạy cục bộ, không phụ thuộc dịch vụ ngoài. Dữ liệu nằm trong một tệp SQLite; ở lần chạy đầu tiên server tự tạo bảng và nạp dữ liệu mẫu (xem mục 3.5).

### 2.2 Tác nhân (Actor)

| Actor | Mô tả |
| :--- | :--- |
| Khách đặt ghế | Xem chuyến, đặt ghế, xem danh sách đơn, hủy đơn |

### 2.3 Chức năng chính

1. Xem danh sách chuyến, lọc theo điểm đến.
2. Đặt ghế cho một chuyến.
3. Xem danh sách đơn đặt.
4. Hủy đơn và hoàn ghế.

### 2.4 Môi trường vận hành

- Backend: Node.js (khuyến nghị bản LTS), không dùng framework web.
- Cơ sở dữ liệu: SQLite 3, dạng tệp cục bộ, không cần cài server riêng.
- Frontend: React chạy trên trình duyệt hiện đại, dựng bằng Vite.
- Giao tiếp: HTTP/JSON; frontend gọi backend qua CORS hoặc qua proxy của Vite.

### 2.5 Ràng buộc và giả định

- Dữ liệu lưu bền trong tệp SQLite; xóa tệp thì hệ thống quay về dữ liệu mẫu ban đầu.
- Backend không dùng framework web (Express, Fastify, NestJS...); chỉ dùng module chuẩn của Node.js và một thư viện truy cập SQLite.
- Được phép dùng project khởi tạo sẵn, thư viện quen thuộc và công cụ AI; người làm phải tự chạy, kiểm tra và giải thích được code.
- Thời gian thực hiện tổng cộng 75 phút (đọc đề và lập trình khoảng 50 phút).
- Mỗi đơn đặt thuộc đúng một chuyến.

### 2.6 Công nghệ sử dụng

| Tầng | Công nghệ | Ghi chú |
| :--- | :--- | :--- |
| Backend | Node.js, module `http` và `node:url` | Không framework; tự định tuyến, tự đọc và kiểm tra JSON |
| Cơ sở dữ liệu | SQLite | Tệp `trip-booking.db`; bật `PRAGMA foreign_keys = ON` |
| Truy cập CSDL | `better-sqlite3` hoặc `node:sqlite` | Đồng bộ, hỗ trợ transaction |
| Frontend | React (Vite) | Component: `RideList`, `BookingForm`, `BookingList`; gọi API bằng `fetch` |
| Kiểm thử | `node:test` hoặc Jest | Chạy trên SQLite `:memory:` để không ảnh hưởng dữ liệu thật |

## 3. Mô hình dữ liệu

### 3.1 Ride (Chuyến)

| Trường | Kiểu | Mô tả |
| :--- | :--- | :--- |
| `id` | string | Mã chuyến (R01, R02, R03) |
| `route` | string | Tuyến, dạng "Điểm đi – Điểm đến" |
| `seatsLeft` | integer ≥ 0 | Số ghế còn trống |
| `pricePerSeat` | integer > 0 | Giá mỗi ghế (đồng) |

### 3.2 Booking (Đơn)

| Trường | Kiểu | Mô tả |
| :--- | :--- | :--- |
| `id` | string | Mã đơn duy nhất, ví dụ BK001 |
| `rideId` | string | Mã chuyến đã đặt |
| `customerName` | string | Tên khách (đã trim) |
| `seats` | integer 1–4 | Số ghế đặt |
| `totalPrice` | integer | `pricePerSeat × seats` |
| `status` | enum | `BOOKED` hoặc `CANCELLED` |

### 3.3 Dữ liệu mẫu

| Mã chuyến | Tuyến | Ghế trống | Giá/ghế (đ) |
| :--- | :--- | ---: | ---: |
| R01 | Hà Nội – Hải Phòng | 3 | 150.000 |
| R02 | Hà Nội – Hải Phòng | 1 | 130.000 |
| R03 | Hà Nội – Ninh Bình | 0 | 120.000 |

### 3.4 Sơ đồ trạng thái của đơn

```text
(tạo đơn) → BOOKED → (hủy) → CANCELLED
                         CANCELLED → (hủy lại) → bị từ chối
```

### 3.5 Lược đồ SQLite

Server chạy đoạn SQL dưới đây khi khởi động. Bảng và dữ liệu mẫu chỉ được tạo nếu chưa tồn tại nên khởi động lại không ghi đè dữ liệu.

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS rides (
  id             TEXT PRIMARY KEY,
  route          TEXT NOT NULL,
  seats_left     INTEGER NOT NULL CHECK (seats_left >= 0),
  price_per_seat INTEGER NOT NULL CHECK (price_per_seat > 0)
);

CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ride_id       TEXT NOT NULL REFERENCES rides(id),
  customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) > 0),
  seats         INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 4),
  total_price   INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'CANCELLED')),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO rides (id, route, seats_left, price_per_seat) VALUES
  ('R01', 'Hà Nội – Hải Phòng', 3, 150000),
  ('R02', 'Hà Nội – Hải Phòng', 1, 130000),
  ('R03', 'Hà Nội – Ninh Bình', 0, 120000);
```

- Mã đơn trả về qua API có dạng `BK` cộng id đệm đủ 3 chữ số (id `1` thành `BK001`); đường dẫn `/bookings/BK001/cancel` được tách lại thành id số.
- Các ràng buộc `CHECK` là lớp bảo vệ thứ hai; validate ở tầng ứng dụng vẫn bắt buộc để trả đúng mã `400`.
- Hàm `LOWER()` của SQLite chỉ xử lý chữ ASCII, nên việc lọc điểm đến thực hiện ở tầng ứng dụng bằng `trim().toLowerCase()`.
- Mọi truy vấn dùng câu lệnh tham số hóa (prepared statement), không nối chuỗi SQL.

## 4. Yêu cầu chức năng

### FR-01: Xem danh sách chuyến

- **Mô tả:** hiển thị các chuyến cùng tuyến và số ghế còn lại.
- **Đầu vào:** tham số tùy chọn `to` (điểm đến).
- **Xử lý:**
  1. Nếu không có `to`, trả toàn bộ chuyến.
  2. Nếu có `to`, chuẩn hóa bằng `trim()` và chuyển chữ thường, so khớp không phân biệt hoa/thường với điểm đến của từng chuyến.
- **Đầu ra:** danh sách chuyến gồm `id`, `route`, `seatsLeft`, `pricePerSeat`.
- **Điều kiện sau:** dữ liệu không thay đổi.

### FR-02: Đặt ghế

- **Mô tả:** khách chọn chuyến, nhập tên và số ghế để tạo đơn.
- **Đầu vào:** `rideId`, `customerName`, `seats` trong JSON body.
- **Xử lý:**
  1. Đọc JSON body; JSON sai cú pháp hoặc thiếu trường thì trả lỗi `400`.
  2. Kiểm tra đầu vào (xem BR-01, BR-02). Sai thì trả lỗi `400`.
  3. Mở transaction SQLite, tìm chuyến theo `rideId`. Không có thì hoàn tác và trả lỗi `404`.
  4. Kiểm tra `seats_left >= seats`. Không đủ thì hoàn tác và trả lỗi `409`.
  5. Trừ `seats_left`, tính `total_price`, thêm đơn trạng thái `BOOKED`, rồi commit.
- **Đầu ra:** thông tin đơn vừa tạo, mã `201`.
- **Điều kiện sau:** khi có lỗi, transaction được hoàn tác: không đơn nào được tạo và số ghế không đổi.

### FR-03: Xem danh sách đơn

- **Mô tả:** hiển thị tất cả đơn đã tạo, kể cả đơn đã hủy.
- **Đầu ra:** `id`, `rideId`, `customerName`, `seats`, `totalPrice`, `status` của từng đơn.

### FR-04: Hủy đơn

- **Mô tả:** đổi trạng thái đơn sang `CANCELLED` và hoàn ghế cho chuyến.
- **Đầu vào:** mã đơn trên đường dẫn (ví dụ `BK001`).
- **Xử lý:**
  1. Tách id số từ mã đơn. Sai định dạng hoặc không có đơn thì trả lỗi `404`.
  2. Mở transaction, đọc đơn. Nếu đơn đã `CANCELLED` thì hoàn tác, trả lỗi `409` và không hoàn ghế.
  3. Đặt `status = 'CANCELLED'` và cộng `seats` vào `seats_left` của chuyến, rồi commit.
- **Đầu ra:** đơn sau khi cập nhật, mã `200`.
- **Điều kiện sau:** đơn vẫn còn trong bảng, ghế được hoàn đúng một lần.

### FR-05: Giao diện React

- `RideList`: danh sách chuyến kèm ô lọc điểm đến (gọi `GET /rides?to=`).
- `BookingForm`: chọn chuyến, nhập tên, nhập số ghế; hiển thị thông báo lỗi do API trả về (`400`, `404`, `409`).
- `BookingList`: danh sách đơn, mỗi đơn `BOOKED` có nút **Hủy**.
- Sau mỗi thao tác thành công, tải lại danh sách chuyến và đơn từ API; backend là nguồn dữ liệu duy nhất.

## 5. Quy tắc nghiệp vụ

| Mã | Quy tắc |
| :--- | :--- |
| BR-01 | `customerName` phải là chuỗi, sau khi `trim()` không được rỗng |
| BR-02 | `seats` phải là số nguyên từ 1 đến 4 (loại 0, 1,5, 5, chuỗi, NaN) |
| BR-03 | Chuyến phải tồn tại và có đủ ghế trống |
| BR-04 | `totalPrice = pricePerSeat × seats` |
| BR-05 | Đơn mới luôn có trạng thái `BOOKED` và mã duy nhất |
| BR-06 | Khi đặt ghế thành công, `seatsLeft` giảm đúng bằng `seats` |
| BR-07 | Chỉ đơn `BOOKED` mới được hủy; hủy lặp bị từ chối |
| BR-08 | Hủy đơn hoàn đúng `seats` ghế, đúng một lần |
| BR-09 | Không xóa đơn khỏi hệ thống, chỉ đổi trạng thái |
| BR-10 | Thao tác lỗi không được làm thay đổi dữ liệu (ghế, đơn) |

## 6. Đặc tả giao diện API

Định dạng dữ liệu: JSON. Header `Content-Type: application/json`.

### 6.1 Tổng hợp endpoint

| Phương thức | Đường dẫn | Chức năng | Mã thành công |
| :--- | :--- | :--- | :--- |
| `GET` | `/rides?to=` | Danh sách chuyến, lọc theo điểm đến | 200 |
| `POST` | `/bookings` | Đặt ghế | 201 |
| `GET` | `/bookings` | Danh sách đơn | 200 |
| `PATCH` | `/bookings/:id/cancel` | Hủy đơn | 200 |

### 6.2 Mã lỗi

| Mã | Ý nghĩa | Tình huống |
| :--- | :--- | :--- |
| 400 | Đầu vào không hợp lệ | Tên rỗng, số ghế ngoài 1–4 hoặc không nguyên, thiếu `rideId` |
| 404 | Không tồn tại | Không có chuyến hoặc không có đơn |
| 409 | Xung đột | Không đủ ghế, hoặc hủy đơn đã hủy |

Thứ tự kiểm tra: **400 → 404 → 409**.

### 6.3 `GET /rides`

**Ví dụ yêu cầu:** `GET /rides?to=hải phòng`

**Phản hồi 200:**

```json
[
  { "id": "R01", "route": "Hà Nội – Hải Phòng", "seatsLeft": 3, "pricePerSeat": 150000 },
  { "id": "R02", "route": "Hà Nội – Hải Phòng", "seatsLeft": 1, "pricePerSeat": 130000 }
]
```

### 6.4 `POST /bookings`

**Yêu cầu:**

```json
{ "rideId": "R01", "customerName": "Nguyễn Văn A", "seats": 2 }
```

**Phản hồi 201:**

```json
{
  "id": "BK001",
  "rideId": "R01",
  "customerName": "Nguyễn Văn A",
  "seats": 2,
  "totalPrice": 300000,
  "status": "BOOKED"
}
```

**Phản hồi lỗi (ví dụ 409):**

```json
{ "error": "Không đủ ghế trống" }
```

### 6.5 `GET /bookings`

**Phản hồi 200:** mảng các đơn có cấu trúc như mục 6.4.

### 6.6 `PATCH /bookings/:id/cancel`

**Phản hồi 200:**

```json
{ "id": "BK001", "status": "CANCELLED", "seats": 2, "totalPrice": 300000 }
```

**Phản hồi lỗi:** `404` nếu không có đơn; `409` nếu đơn đã hủy.

## 7. Yêu cầu phi chức năng

| Mã | Nhóm | Yêu cầu |
| :--- | :--- | :--- |
| NFR-01 | Tính đúng đắn | Số ghế luôn nhất quán: ghế còn lại cộng ghế của các đơn `BOOKED` bằng số ghế ban đầu |
| NFR-02 | Tính nguyên tử | Kiểm tra ghế, trừ ghế và tạo đơn chạy trong một transaction SQLite; lệnh trừ ghế có điều kiện `seats_left >= ?` để không đặt vượt số ghế khi có nhiều request đồng thời |
| NFR-03 | Hiệu năng | Mỗi API phản hồi dưới 200 ms trong điều kiện chạy cục bộ |
| NFR-04 | Dễ bảo trì | Tách lớp: router thủ công, service (logic nghiệp vụ), repository (truy vấn SQLite); lỗi dùng kiểu riêng (Validation, NotFound, Conflict) |
| NFR-05 | Dễ kiểm thử | Service và repository kiểm thử được trên SQLite `:memory:`, không cần mở HTTP |
| NFR-06 | Khả năng chạy | Backend chạy bằng `npm install` và `npm start`; frontend chạy bằng `npm run dev`; README ghi rõ lệnh, phiên bản Node và phần chưa hoàn thành |
| NFR-07 | Bảo mật cơ bản | Truy vấn SQL tham số hóa; không đưa dữ liệu thật, mã nguồn nội bộ hay khóa bí mật vào công cụ AI; không có khóa bí mật trong mã nguồn |
| NFR-08 | Phản hồi lỗi | Phản hồi lỗi luôn là JSON có trường `error`, kèm đúng mã HTTP |
| NFR-09 | Định tuyến thủ công | Backend tự khớp phương thức và đường dẫn; đường dẫn hoặc phương thức không được hỗ trợ trả `404` dạng JSON |
| NFR-10 | CORS | Backend gửi header CORS và xử lý yêu cầu `OPTIONS`, hoặc frontend dùng proxy của Vite |
| NFR-11 | Lưu trữ | Dữ liệu lưu bền trong SQLite; khởi động lại không mất dữ liệu và không nạp trùng dữ liệu mẫu |

## 8. Kịch bản kiểm thử chấp nhận

Thực hiện **theo đúng thứ tự** trên dữ liệu mẫu ban đầu.

| # | Thao tác | Kết quả mong đợi | Mã |
| :--- | :--- | :--- | :--- |
| T1 | R01 đặt 2 ghế | `totalPrice` 300.000; R01 còn 1 ghế | 201 |
| T2 | R02 đặt 2 ghế | Báo lỗi; R02 vẫn còn 1 ghế | 409 |
| T3 | R02 đặt 1 ghế | `totalPrice` 130.000; R02 còn 0 ghế | 201 |
| T4 | Hủy đơn R02 vừa đặt | Trạng thái `CANCELLED`; R02 còn 1 ghế | 200 |
| T5 | Hủy lại cùng đơn | Bị từ chối; R02 vẫn còn 1 ghế | 409 |
| T6a | Đặt 0 ghế | Báo lỗi; không tạo đơn | 400 |
| T6b | Đặt 1,5 ghế | Báo lỗi; không tạo đơn | 400 |
| T6c | Đặt 5 ghế | Báo lỗi; không tạo đơn | 400 |
| T6d | Tên rỗng hoặc chỉ khoảng trắng | Báo lỗi; không tạo đơn | 400 |

### Kiểm thử bổ sung

| # | Thao tác | Kết quả mong đợi | Mã |
| :--- | :--- | :--- | :--- |
| T7 | Đặt ghế R03 (0 ghế) | Báo lỗi hết ghế | 409 |
| T8 | Đặt ghế với `rideId` không tồn tại | Báo lỗi | 404 |
| T9 | Hủy đơn với `id` không tồn tại | Báo lỗi | 404 |
| T10 | `GET /rides?to=  HẢI PHÒNG  ` (có khoảng trắng, chữ hoa) | Trả R01 và R02 | 200 |
| T11 | `GET /rides?to=Ninh Bình` | Trả R03 | 200 |
| T12 | `GET /bookings` sau T1–T6 | Có 2 đơn: 1 `BOOKED` (R01), 1 `CANCELLED` (R02) | 200 |

## 9. Ma trận truy vết

| Yêu cầu | Quy tắc liên quan | API | Kiểm thử |
| :--- | :--- | :--- | :--- |
| FR-01 | – | `GET /rides` | T10, T11 |
| FR-02 | BR-01 đến BR-06, BR-10 | `POST /bookings` | T1, T2, T3, T6, T7, T8 |
| FR-03 | BR-09 | `GET /bookings` | T12 |
| FR-04 | BR-07 đến BR-09 | `PATCH /bookings/:id/cancel` | T4, T5, T9 |
| NFR-02 | BR-10 | `POST /bookings` | T2, T3 |

## 10. Điểm cộng và hướng mở rộng

- **Unit test** cho lớp service (Jest hoặc `node:test`) trên SQLite `:memory:`, phủ toàn bộ kịch bản mục 8.
- **Tách logic nghiệp vụ** khỏi router để dễ sửa khi đổi yêu cầu.
- **Chống gửi trùng:** hỗ trợ header `Idempotency-Key` cho `POST /bookings`.
- **Tranh chấp đồng thời:** dùng transaction và lệnh `UPDATE rides SET seats_left = seats_left - ? WHERE id = ? AND seats_left >= ?`; nếu không dòng nào bị ảnh hưởng thì hết ghế và trả `409`. SQLite chỉ cho một transaction ghi tại một thời điểm nên không đặt vượt ghế. Khi chuyển sang PostgreSQL hoặc MySQL cần khóa dòng (`SELECT ... FOR UPDATE`) hoặc khóa lạc quan.

## 11. Bàn giao

- Thư mục mã nguồn hoặc tệp ZIP gồm backend và frontend, **không kèm `node_modules`**; không cần nộp tệp `.db` vì server tự tạo và nạp dữ liệu mẫu.
- README ghi: lệnh cài đặt và chạy cho backend và frontend, các endpoint, phần chưa hoàn thành, và những phần có sự hỗ trợ của AI.
- Demo trực tiếp và giải thích code; có thể được yêu cầu sửa một yêu cầu nhỏ ngay tại chỗ.
- Không cần deploy hay tạo repo công khai.
