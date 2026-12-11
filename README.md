# Mini Trip Booking

Hệ thống đặt ghế xe thu nhỏ chạy cục bộ (Project Test – SOCGO Technical Recruitment), xây dựng theo đặc tả [SRS – Hệ thống Mini Trip Booking.docx](docs/SRS%20%E2%80%93%20H%E1%BB%87%20th%E1%BB%91ng%20Mini%20Trip%20Booking.docx).

## 1. Công nghệ & Yêu cầu môi trường

- **Node.js khuyến nghị**: `>= 22.5.0` (đã kiểm chứng trên `Node.js v26.13.1`, `npm 11.20.0`).
- **Backend**: Node.js thuần (`node:http`, `node:url`, `node:crypto`), **không sử dụng framework web** và **0 dependency ngoài**.
- **Cơ sở dữ liệu**: SQLite 3 cục bộ (`backend/trip-booking.db`) thông qua module tích hợp sẵn `node:sqlite` (`DatabaseSync`), bật `PRAGMA foreign_keys = ON` và `PRAGMA journal_mode = WAL`.
- **Kiểm thử**: `node:test` + `node:assert/strict` chạy trực tiếp trên SQLite `:memory:`.
- **Frontend**: React 19 + Vite 6, gọi API bằng `fetch` (hỗ trợ cả Vite proxy lẫn CORS).

## 2. Cấu trúc thư mục

```text
.
├── AGENTS.md
├── README.md
├── docs/
│   └── SRS – Hệ thống Mini Trip Booking.docx
├── backend/
│   ├── package.json
│   └── src/
│       ├── index.js                      # Điểm khởi chạy server & quản lý vòng đời DB
│       ├── server.js                     # HTTP server thuần, CORS, OPTIONS, đọc JSON body, map lỗi
│       ├── router.js                     # Định tuyến thủ công, trả 404 JSON nếu không khớp
│       ├── db.js                         # Kết nối SQLite, schema + seed, runInTransaction()
│       ├── errors.js                     # ValidationError (400), NotFoundError (404), ConflictError (409)
│       ├── repositories/                 # Truy vấn SQLite tham số hóa (prepared statements)
│       │   ├── rideRepository.js
│       │   ├── bookingRepository.js
│       │   └── idempotencyRepository.js
│       ├── services/                     # Logic nghiệp vụ, validate, lọc tiếng Việt, mã đơn BKxxx
│       │   ├── rideService.js
│       │   └── bookingService.js
│       └── __tests__/
│           ├── acceptance.test.js        # Kịch bản T1–T12 + bất biến NFR-01 trên :memory:
│           ├── idempotency.test.js       # Kiểm thử Idempotency-Key chống gửi trùng
│           └── router.test.js            # Kiểm thử HTTP, CORS, OPTIONS, JSON lỗi, 404
└── frontend/
    ├── package.json
    ├── vite.config.js                    # Proxy /rides và /bookings -> http://localhost:3000
    └── src/
        ├── api.js
        ├── App.jsx
        ├── styles.css
        └── components/
            ├── RideList.jsx
            ├── BookingForm.jsx
            └── BookingList.jsx
```

## 3. Hướng dẫn cài đặt và chạy

### Backend (cổng mặc định `3000`)

```bash
cd backend
npm install
npm start
```

- Lần đầu khởi động, server tự tạo tệp `backend/trip-booking.db`, khởi tạo bảng và nạp dữ liệu mẫu (`R01: 3 ghế`, `R02: 1 ghế`, `R03: 0 ghế`).
- Khởi động lại server không làm mất dữ liệu và không nạp trùng dữ liệu mẫu.
- Để đặt lại dữ liệu về trạng thái ban đầu, dừng server và xóa tệp `backend/trip-booking.db` (cùng `-wal`/`-shm` nếu có), sau đó chạy lại `npm start`.
- Có thể tùy chỉnh cổng bằng biến môi trường `PORT` (ví dụ `PORT=4000 npm start`).

### Chạy kiểm thử tự động (Backend)

```bash
cd backend
npm test
```

Bộ test chạy trên SQLite `:memory:` (không ảnh hưởng dữ liệu thật) gồm 18 test case phủ toàn bộ kịch bản **T1–T12**, bất biến **NFR-01**, tính năng **Idempotency-Key**, và **HTTP/Router/CORS**.

### Frontend (cổng mặc định `5173`)

Mở một terminal khác:

```bash
cd frontend
npm install
npm run dev
```

Truy cập ứng dụng tại `http://localhost:5173`.

- Mặc định Vite proxy tự chuyển tiếp `/rides` và `/bookings` sang `http://localhost:3000`.
- Nếu muốn gọi trực tiếp Backend qua CORS ở địa chỉ khác, đặt biến môi trường `VITE_API_URL=http://localhost:3000`.
- Build bản production: `npm run build`.

## 4. Danh sách API Endpoint

Tất cả phản hồi đều có `Content-Type: application/json; charset=utf-8`. Mọi lỗi trả về dạng `{ "error": "<thông báo>" }` theo đúng thứ tự kiểm tra **`400 → 404 → 409`**.

| Phương thức | Đường dẫn | Chức năng | Mã thành công | Mã lỗi |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/rides` hoặc `/rides?to=` | Lấy danh sách chuyến, lọc điểm đến không phân biệt hoa/thường tiếng Việt | `200` | — |
| `POST` | `/bookings` | Đặt ghế cho một chuyến (hỗ trợ header tùy chọn `Idempotency-Key`) | `201` | `400`, `404`, `409` |
| `GET` | `/bookings` | Lấy tất cả đơn (bao gồm cả `BOOKED` và `CANCELLED`) | `200` | — |
| `PATCH` | `/bookings/:id/cancel` | Hủy đơn `BOOKED` và hoàn ghế cho chuyến | `200` | `404`, `409` |

### Chống gửi trùng (`Idempotency-Key`)

- Khi gửi `POST /bookings` kèm header `Idempotency-Key: <chuỗi duy nhất>`:
  - Nếu gửi lại cùng `Idempotency-Key` và cùng nội dung (`rideId`, `customerName`, `seats`): trả lại nguyên phản hồi `201` ban đầu, không trừ ghế lần 2 và không tạo thêm đơn.
  - Nếu tái sử dụng cùng `Idempotency-Key` cho một nội dung khác: trả về `409 Conflict`.

## 5. Phần chưa hoàn thành & Phạm vi

- **Trong phạm vi SRS**: Đã hoàn thành đầy đủ 100% yêu cầu chức năng (FR-01 đến FR-05), quy tắc nghiệp vụ (BR-01 đến BR-10), yêu cầu phi chức năng (NFR-01 đến NFR-11), kịch bản kiểm thử (T1–T12) và các hạng mục điểm cộng (unit test trên `:memory:`, tách lớp `router/service/repository`, `Idempotency-Key`, transaction `BEGIN IMMEDIATE` với `UPDATE ... WHERE seats_left >= ?`). Không có hạng mục nào trong phạm vi chưa hoàn thành.
- **Ngoài phạm vi SRS (cố tình không thêm)**: Đăng nhập/phân quyền, bản đồ, thanh toán, WebSocket, cấu hình deploy/CI-CD.

## 6. Ghi chú phần có sự hỗ trợ của AI

- AI coding assistant được sử dụng để rà soát đặc tả SRS, thiết kế kiến trúc phân lớp, sinh mã nguồn khởi tạo cho Backend (Node.js thuần + `node:sqlite`), Frontend (React + Vite), bộ kiểm thử tự động (`node:test`) và tài liệu `README.md`.
- Toàn bộ logic nghiệp vụ, transaction SQLite, kịch bản kiểm thử T1–T12 và quá trình build/chạy thực tế đã được kiểm chứng trực tiếp cục bộ.

