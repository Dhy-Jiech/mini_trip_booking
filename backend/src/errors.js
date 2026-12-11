export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Dữ liệu đầu vào không hợp lệ') {
    super(message, 400);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Không tìm thấy tài nguyên') {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Xung đột trạng thái dữ liệu') {
    super(message, 409);
  }
}

