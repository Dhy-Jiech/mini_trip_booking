import http from 'node:http';
import { AppError, ValidationError } from './errors.js';
import { createRouter } from './router.js';

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
}

function sendJson(res, statusCode, payload) {
  const json = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
  });
  res.end(json);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        reject(new ValidationError('Kích thước dữ liệu gửi lên quá lớn'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (raw.trim().length === 0) {
        reject(new ValidationError('Thiếu JSON body trong yêu cầu'));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new ValidationError('JSON body sai cú pháp'));
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(new ValidationError('Không thể đọc dữ liệu yêu cầu'));
    });
  });
}

export function createHttpServer({ rideService, bookingService }) {
  const route = createRouter({ rideService, bookingService });

  return http.createServer(async (req, res) => {
    setCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const method = req.method ?? 'GET';
      const pathname = url.pathname;

      let body;
      if (method === 'POST' && pathname === '/bookings') {
        body = await readJsonBody(req);
      }

      const { statusCode, data } = route({
        method,
        pathname,
        searchParams: url.searchParams,
        body,
        headers: req.headers,
      });

      sendJson(res, statusCode, data);
    } catch (error) {
      if (error instanceof AppError) {
        sendJson(res, error.statusCode, { error: error.message });
        return;
      }

      console.error('Unexpected server error:', error);
      sendJson(res, 500, { error: 'Lỗi hệ thống nội bộ' });
    }
  });
}

