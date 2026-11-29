/**
 * Nội dung thanh thông báo đầu trang. Thêm/bớt tin ở đây, không cần sửa giao diện.
 * `text` có thể chứa {jobs} và {companies}: thay bằng số tin đang tuyển / số công ty đã xác minh (lấy từ API).
 */
export type Announcement = { tag: string; tone: 'accent' | 'green' | 'sky' | 'violet' | 'amber'; text: string; to?: string; cta?: string };

export const ANNOUNCEMENTS: Announcement[] = [
  { tag: 'Mới', tone: 'accent', text: 'Tạo CV online với 3 mẫu chuyên nghiệp, xem trước và tải PDF chuẩn tiếng Việt chỉ trong 5 phút', to: '/ung-vien/cv/tao', cta: 'Tạo CV ngay' },
  { tag: 'Hot', tone: 'green', text: '{jobs} việc làm đang tuyển từ {companies} công ty đã được JobNPH xác minh', to: '/viec-lam', cta: 'Xem việc làm' },
  { tag: 'Cập nhật', tone: 'sky', text: 'Thông báo theo thời gian thực: biết ngay khi nhà tuyển dụng xem hồ sơ hoặc hẹn lịch phỏng vấn với bạn', to: '/dang-ky', cta: 'Tạo tài khoản' },
  { tag: 'Mẹo', tone: 'violet', text: 'Gõ không dấu vẫn tìm đúng — thử “ke toan”, “lap trinh vien” hoặc “nhan su”', to: '/viec-lam?q=ke%20toan', cta: 'Thử ngay' },
  { tag: 'Nhà tuyển dụng', tone: 'amber', text: 'Đăng tin miễn phí, duyệt trong ngày, quản lý ứng viên bằng bảng kéo thả trực quan', to: '/dang-ky', cta: 'Đăng tin' },
  { tag: 'An toàn', tone: 'accent', text: 'JobNPH không bao giờ thu phí ứng viên. Hãy cảnh giác với tin tuyển dụng yêu cầu đặt cọc hay nộp tiền' },
];
