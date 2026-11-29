/** Dữ liệu mẫu tĩnh cho seed. Ngành cha lấy theo danh sách trong bộ dữ liệu mẫu của khóa học. */
export const CATEGORY_TREE: Record<string, string[]> = {
  'Công nghệ thông tin': ['Lập trình Backend', 'Lập trình Frontend', 'Kiểm thử phần mềm', 'Phân tích dữ liệu'],
  'Kế toán - Kiểm toán': ['Kế toán tổng hợp', 'Kế toán thuế', 'Kiểm toán'],
  Marketing: ['Digital Marketing', 'Content Marketing', 'Thương hiệu'],
  'Kinh doanh - Bán hàng': ['Bán hàng B2B', 'Bán hàng bán lẻ', 'Phát triển thị trường'],
  'Nhân sự': ['Tuyển dụng', 'C&B - Lương thưởng'],
  'Thiết kế': ['Thiết kế đồ họa', 'Thiết kế UI/UX', 'Thiết kế nội thất'],
  'Xây dựng': ['Kỹ sư xây dựng', 'Giám sát công trình'],
  'Sản xuất': ['Quản lý sản xuất', 'QA/QC'],
  'Logistics - Vận tải': ['Xuất nhập khẩu', 'Kho vận'],
  'Giáo dục': ['Giáo viên', 'Trợ giảng'],
  'Y tế': ['Điều dưỡng', 'Dược sĩ'],
  'Ngân hàng - Tài chính': ['Giao dịch viên', 'Phân tích tài chính'],
  'Bất động sản': ['Môi giới bất động sản', 'Quản lý tòa nhà'],
  'Du lịch - Nhà hàng - Khách sạn': ['Lễ tân', 'Điều hành tour'],
  'Pháp lý': ['Chuyên viên pháp chế', 'Luật sư'],
  'Chăm sóc khách hàng': ['Tổng đài viên', 'Chăm sóc khách hàng online'],
  'Hành chính - Văn phòng': ['Hành chính', 'Thư ký - Trợ lý'],
  'Điện - Điện tử': ['Kỹ sư điện', 'Kỹ thuật viên điện tử'],
  'Nông nghiệp': ['Kỹ sư nông nghiệp', 'Chăn nuôi - Thú y'],
  'Truyền thông - Báo chí': ['Biên tập viên', 'Phóng viên'],
};

/** Tiêu đề tin theo ngành con (chỉ số trùng với CATEGORY_TREE). */
export const JOB_TITLES: Record<string, string[]> = {
  'Lập trình Backend': ['Backend Developer NodeJS', 'Lập trình viên Java Spring Boot', 'Golang Developer', 'PHP Laravel Developer'],
  'Lập trình Frontend': ['Frontend Developer ReactJS', 'Lập trình viên VueJS', 'Mobile Developer React Native'],
  'Kiểm thử phần mềm': ['Tester phần mềm', 'QA Automation Engineer', 'Manual Tester'],
  'Phân tích dữ liệu': ['Data Analyst', 'Chuyên viên phân tích dữ liệu', 'BI Developer'],
  'Kế toán tổng hợp': ['Kế toán tổng hợp', 'Kế toán trưởng', 'Kế toán nội bộ'],
  'Kế toán thuế': ['Kế toán thuế', 'Chuyên viên thuế'],
  'Kiểm toán': ['Trợ lý kiểm toán', 'Kiểm toán viên nội bộ'],
  'Digital Marketing': ['Chuyên viên Digital Marketing', 'Chuyên viên quảng cáo Facebook Ads', 'SEO Specialist'],
  'Content Marketing': ['Content Writer', 'Chuyên viên sáng tạo nội dung'],
  'Thương hiệu': ['Brand Executive', 'Chuyên viên thương hiệu'],
  'Bán hàng B2B': ['Nhân viên kinh doanh B2B', 'Account Manager'],
  'Bán hàng bán lẻ': ['Nhân viên bán hàng', 'Cửa hàng trưởng'],
  'Phát triển thị trường': ['Nhân viên phát triển thị trường', 'Trưởng nhóm kinh doanh'],
  'Tuyển dụng': ['Chuyên viên tuyển dụng', 'Talent Acquisition Specialist'],
  'C&B - Lương thưởng': ['Chuyên viên C&B', 'Chuyên viên tính lương'],
  'Thiết kế đồ họa': ['Thiết kế đồ họa', 'Graphic Designer'],
  'Thiết kế UI/UX': ['UI/UX Designer', 'Product Designer'],
  'Thiết kế nội thất': ['Kiến trúc sư nội thất', 'Họa viên nội thất'],
  'Kỹ sư xây dựng': ['Kỹ sư kết cấu', 'Kỹ sư dự toán'],
  'Giám sát công trình': ['Giám sát công trình', 'Chỉ huy trưởng công trình'],
  'Quản lý sản xuất': ['Quản đốc xưởng', 'Kỹ sư sản xuất'],
  'QA/QC': ['Nhân viên QC', 'Trưởng phòng QA'],
  'Xuất nhập khẩu': ['Nhân viên xuất nhập khẩu', 'Chứng từ xuất nhập khẩu'],
  'Kho vận': ['Thủ kho hàng hóa', 'Điều phối vận tải'],
  'Giáo viên': ['Giáo viên tiếng Anh', 'Giáo viên Toán THCS'],
  'Trợ giảng': ['Trợ giảng tiếng Anh', 'Trợ giảng lập trình'],
  'Điều dưỡng': ['Điều dưỡng viên', 'Điều dưỡng trưởng'],
  'Dược sĩ': ['Dược sĩ bán thuốc', 'Trình dược viên'],
  'Giao dịch viên': ['Giao dịch viên ngân hàng', 'Chuyên viên tư vấn tài chính'],
  'Phân tích tài chính': ['Chuyên viên phân tích tài chính', 'Chuyên viên thẩm định tín dụng'],
  'Môi giới bất động sản': ['Chuyên viên tư vấn bất động sản', 'Môi giới nhà đất'],
  'Quản lý tòa nhà': ['Quản lý tòa nhà', 'Nhân viên vận hành tòa nhà'],
  'Lễ tân': ['Lễ tân khách sạn', 'Lễ tân văn phòng'],
  'Điều hành tour': ['Điều hành tour du lịch', 'Hướng dẫn viên du lịch'],
  'Chuyên viên pháp chế': ['Chuyên viên pháp chế', 'Chuyên viên pháp lý doanh nghiệp'],
  'Luật sư': ['Luật sư tư vấn', 'Trợ lý luật sư'],
  'Tổng đài viên': ['Nhân viên tổng đài', 'Nhân viên Telesales'],
  'Chăm sóc khách hàng online': ['Nhân viên chăm sóc khách hàng online', 'Chuyên viên hỗ trợ khách hàng'],
  'Hành chính': ['Nhân viên hành chính', 'Trưởng phòng hành chính'],
  'Thư ký - Trợ lý': ['Thư ký giám đốc', 'Trợ lý kinh doanh'],
  'Kỹ sư điện': ['Kỹ sư điện công nghiệp', 'Kỹ sư điện tòa nhà'],
  'Kỹ thuật viên điện tử': ['Kỹ thuật viên điện tử', 'Kỹ thuật viên sửa chữa'],
  'Kỹ sư nông nghiệp': ['Kỹ sư nông nghiệp', 'Kỹ sư trồng trọt'],
  'Chăn nuôi - Thú y': ['Bác sĩ thú y', 'Kỹ thuật viên chăn nuôi'],
  'Biên tập viên': ['Biên tập viên nội dung', 'Biên tập viên video'],
  'Phóng viên': ['Phóng viên kinh tế', 'Phóng viên thể thao'],
};

export const SKILLS = [
  'ReactJS', 'VueJS', 'Angular', 'NodeJS', 'NestJS', 'ExpressJS', 'TypeScript', 'JavaScript', 'Java', 'Spring Boot',
  'Golang', 'PHP', 'Laravel', 'Python', 'Django', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Docker', 'Kubernetes',
  'AWS', 'Git', 'Figma', 'Photoshop', 'Illustrator', 'Excel', 'Power BI', 'Tiếng Anh', 'Tiếng Nhật', 'Tiếng Hàn',
  'Tiếng Trung', 'Giao tiếp', 'Đàm phán', 'Thuyết trình', 'Làm việc nhóm', 'Quản lý thời gian', 'SEO', 'Facebook Ads',
  'Google Ads', 'Content Writing', 'MISA', 'Kế toán thuế', 'Báo cáo tài chính', 'AutoCAD', 'Revit', 'SketchUp',
  'Tin học văn phòng', 'Lái xe', 'Bán hàng', 'Chăm sóc khách hàng', 'Quản lý dự án', 'Agile/Scrum', 'Testing',
  'Selenium', 'Data Analysis', 'Machine Learning', 'Linux', 'Network', 'Logistics',
];

export const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
export const MIDDLE_NAMES = ['Văn', 'Thị', 'Minh', 'Hữu', 'Ngọc', 'Quốc', 'Thanh', 'Đức', 'Anh', 'Gia'];
export const FIRST_NAMES = ['An', 'Bình', 'Cường', 'Dũng', 'Hà', 'Hải', 'Hùng', 'Lan', 'Linh', 'Nam', 'Phúc', 'Quân', 'Sơn', 'Trang', 'Tuấn', 'Vy'];
export const COMPANY_TYPES = ['TNHH', 'Cổ phần', 'TNHH MTV', 'TNHH Thương mại', 'Cổ phần Công nghệ'];
export const COMPANY_NAMES = ['An Phát', 'Hưng Thịnh', 'Minh Long', 'Đại Việt', 'Phương Nam', 'Sao Mai', 'Việt Tín', 'Thành Công', 'Hoàng Gia', 'Tân Á'];
export const STREETS = ['Nguyễn Trãi', 'Lê Lợi', 'Trần Hưng Đạo', 'Hai Bà Trưng', 'Lý Thường Kiệt', 'Phạm Văn Đồng', 'Nguyễn Huệ', 'Điện Biên Phủ', 'Võ Văn Kiệt', 'Láng Hạ'];
export const QUALIFICATIONS = ['Trung cấp', 'Cao đẳng', 'Đại học', 'Thạc sĩ', 'Không yêu cầu'];
export const WORKING_TIMES = ['Thứ 2 - Thứ 6, 8:00 - 17:00', 'Thứ 2 - Thứ 6, 8:30 - 17:30', 'Thứ 2 - Sáng thứ 7', 'Ca xoay', 'Linh hoạt'];
/** Tỉnh lớn được chọn nhiều hơn để dữ liệu giống thực tế. */
export const HOT_PROVINCES = [1, 1, 1, 79, 79, 79, 48, 31, 92, 24];
