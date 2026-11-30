// Cấu hình lúc chạy (không cần build lại). Trên production, Nginx ghi đè file này khi khởi động
// từ biến môi trường của container (xem infra/nginx/docker-entrypoint.d/40-jobnph.sh).
// Máy dev: để trống → tắt theo dõi lỗi.
window.__JOBNPH_CONFIG__ = {};
