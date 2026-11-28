import type { CvBuilderData } from './schema';

/** Dữ liệu mẫu (dùng cho test và ảnh thu nhỏ của mẫu CV). */
export const sampleCv: CvBuilderData = {
  personal: { fullName: 'Nguyễn Văn Ánh', title: 'Kỹ sư phần mềm', email: 'anh@example.com', phone: '0912345678', address: 'Cầu Giấy, Hà Nội' },
  objective: 'Trở thành kỹ sư backend vững vàng, đóng góp vào sản phẩm phục vụ hàng triệu người dùng Việt Nam.',
  experiences: [{ company: 'Công ty Phần mềm Sao Việt', position: 'Lập trình viên NodeJS', startDate: '2024-03', endDate: null, description: 'Xây dựng API tuyển dụng, tối ưu truy vấn PostgreSQL.' }],
  educations: [{ school: 'Đại học Thăng Long', major: 'Khoa học máy tính', startDate: '2020-09', endDate: '2024-06' }],
  skills: [{ name: 'NestJS', level: 4 }, { name: 'Tiếng Anh', level: 3 }],
  projects: [{ name: 'JobNPH', role: 'Fullstack', description: 'Nền tảng tuyển dụng có thông báo realtime.', link: 'https://github.com/PhuHuy04/jobnph' }],
};
