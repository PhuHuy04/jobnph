/**
 * Hồ sơ công ty demo: tên, tên miền, giới thiệu theo lĩnh vực.
 * Tên ghép từ thương hiệu (2 âm tiết hoặc tên tiếng Anh) + lĩnh vực + loại hình, theo đúng cách đặt tên
 * doanh nghiệp ở Việt Nam. Cố ý tránh tên các doanh nghiệp/ngân hàng lớn có thật.
 * Hàm thuần, xác định theo `index` → seed lại hay đổi tên dữ liệu cũ đều ra cùng kết quả.
 */
import { toSlug } from '../../../common/utils/slug.js';

type Industry = {
  /** Từ chỉ lĩnh vực trong tên: "Công ty Cổ phần <Công nghệ> Thiên Long" */
  word: string;
  /** Hậu tố tên miền: thienlong-tech.vn */
  domain: string;
  intro: string;
  highlights: string[];
};

export const INDUSTRIES: Industry[] = [
  { word: 'Công nghệ', domain: 'tech', intro: 'phát triển phần mềm và giải pháp chuyển đổi số cho doanh nghiệp trong và ngoài nước', highlights: ['Dự án với khách hàng Nhật Bản, Singapore, Úc', 'Quy trình Agile/Scrum, review code nghiêm túc', 'Ngân sách học tập và chứng chỉ hằng năm'] },
  { word: 'Giải pháp Phần mềm', domain: 'soft', intro: 'xây dựng hệ thống quản trị doanh nghiệp (ERP, CRM) và ứng dụng di động', highlights: ['Sản phẩm phục vụ hơn 2.000 doanh nghiệp', 'Làm việc hybrid, 2 ngày tại nhà mỗi tuần', 'Thưởng dự án theo quý'] },
  { word: 'Thương mại Dịch vụ', domain: 'trading', intro: 'phân phối hàng tiêu dùng nhanh tới hệ thống siêu thị và đại lý trên toàn quốc', highlights: ['Hệ thống phân phối tại 45 tỉnh thành', 'Thu nhập theo doanh số, không giới hạn', 'Du lịch hè và team building hằng năm'] },
  { word: 'Đầu tư Xây dựng', domain: 'construction', intro: 'thi công công trình dân dụng, nhà xưởng công nghiệp và hạ tầng giao thông', highlights: ['Hơn 120 công trình đã bàn giao', 'Phụ cấp công trường, ăn ở đầy đủ', 'Đóng bảo hiểm trên toàn bộ lương'] },
  { word: 'Logistics', domain: 'logistics', intro: 'cung cấp dịch vụ vận tải, kho bãi và thủ tục hải quan cho hàng xuất nhập khẩu', highlights: ['Mạng lưới kho tại Hà Nội, Hải Phòng, TP.HCM', 'Đội xe container hơn 80 đầu kéo', 'Đào tạo nghiệp vụ hải quan bài bản'] },
  { word: 'Dược phẩm', domain: 'pharma', intro: 'sản xuất và phân phối dược phẩm, thực phẩm chức năng đạt chuẩn GMP-WHO', highlights: ['Nhà máy đạt chuẩn GMP-WHO', 'Khám sức khỏe định kỳ cho nhân viên và người thân', 'Lộ trình lên trình dược viên trưởng vùng'] },
  { word: 'Thực phẩm', domain: 'food', intro: 'chế biến nông sản, thực phẩm sạch cung cấp cho chuỗi nhà hàng và xuất khẩu', highlights: ['Sản phẩm có mặt tại 6 quốc gia', 'Bữa trưa miễn phí tại công ty', 'Thưởng tháng 13 và thưởng hiệu quả'] },
  { word: 'Giáo dục', domain: 'edu', intro: 'đào tạo ngoại ngữ và kỹ năng cho học sinh, sinh viên và người đi làm', highlights: ['Hệ thống 18 cơ sở trên toàn quốc', 'Môi trường trẻ, sáng tạo', 'Miễn phí khóa học cho nhân viên'] },
  { word: 'Du lịch Lữ hành', domain: 'travel', intro: 'tổ chức tour trong nước, quốc tế và dịch vụ sự kiện doanh nghiệp', highlights: ['Hơn 50.000 lượt khách mỗi năm', 'Được đi famtrip khảo sát tuyến mới', 'Thưởng theo doanh thu tour'] },
  { word: 'Bất động sản', domain: 'land', intro: 'phát triển và phân phối các dự án căn hộ, nhà phố tại các thành phố lớn', highlights: ['Hoa hồng cạnh tranh, thanh toán nhanh', 'Đào tạo kỹ năng tư vấn miễn phí', 'Lộ trình lên trưởng nhóm sau 12 tháng'] },
  { word: 'Sản xuất Cơ khí', domain: 'mech', intro: 'chế tạo khuôn mẫu, linh kiện cơ khí chính xác cho ngành ô tô và điện tử', highlights: ['Khách hàng là các tập đoàn FDI', 'Xe đưa đón và bữa ăn ca', 'Đào tạo vận hành máy CNC'] },
  { word: 'Truyền thông', domain: 'media', intro: 'cung cấp dịch vụ quảng cáo số, sản xuất nội dung và tổ chức sự kiện', highlights: ['Làm việc với nhiều nhãn hàng lớn', 'Không gian làm việc mở, sáng tạo', 'Thưởng chiến dịch'] },
  { word: 'Năng lượng', domain: 'energy', intro: 'đầu tư, lắp đặt hệ thống điện mặt trời áp mái và giải pháp tiết kiệm năng lượng', highlights: ['Hơn 300 dự án điện mặt trời', 'Phụ cấp đi lại, công tác phí', 'Chế độ phúc lợi đầy đủ theo luật'] },
  { word: 'Tư vấn Tài chính', domain: 'finance', intro: 'tư vấn kế toán, thuế và tài chính doanh nghiệp cho khách hàng vừa và nhỏ', highlights: ['Hơn 1.500 khách hàng doanh nghiệp', 'Hỗ trợ thi chứng chỉ CPA, ACCA', 'Làm việc thứ 2 – thứ 6'] },
  { word: 'Thời trang', domain: 'fashion', intro: 'thiết kế, sản xuất và bán lẻ thời trang công sở qua hệ thống cửa hàng và online', highlights: ['Chuỗi 35 cửa hàng', 'Giảm giá 40% sản phẩm cho nhân viên', 'Môi trường năng động'] },
  { word: 'Nội thất', domain: 'interior', intro: 'thiết kế và thi công nội thất văn phòng, căn hộ và khách sạn', highlights: ['Xưởng sản xuất 5.000 m²', 'Thưởng theo công trình', 'Được tham gia dự án khách sạn 5 sao'] },
];

const FIRST = ['Thiên', 'Hải', 'Kim', 'Bảo', 'Phú', 'An', 'Minh', 'Tân', 'Nam', 'Trường', 'Hòa', 'Phúc', 'Gia', 'Bình', 'Ánh', 'Hoàng', 'Tâm', 'Nhật', 'Quang', 'Thái', 'Lạc', 'Ngọc', 'Khải', 'Thành', 'Đức', 'Phong', 'Vĩnh', 'Hồng', 'Trúc', 'Sơn'];
const SECOND = ['Long', 'Âu', 'Phát', 'Tín', 'Khang', 'Khôi', 'Hưng', 'Việt', 'Lộc', 'Dương', 'Quang', 'Đăng', 'Xuân', 'Thịnh', 'Nguyên', 'Hà', 'Phong', 'Anh', 'Sơn', 'Vũ'];
/** Thương hiệu tiếng Anh — hay gặp ở công ty công nghệ, truyền thông, thời trang. */
const LATIN = ['Pixel Forge', 'BlueWave', 'Greenfield', 'BrightPath', 'Northstar', 'Kaizen Labs', 'Sunrise Digital', 'Lumen', 'Orbit Studio', 'Bamboo Tech', 'Silverline', 'Maple', 'Crestview', 'Nexis', 'Upriver', 'Coral', 'Tidewater', 'Ironleaf', 'Skyward', 'Monsoon', 'Cobalt Bay', 'Lantern', 'Redwood', 'Harbor Lane', 'Starfruit', 'Indigo'];
/** Mọi cặp FIRST × SECOND (599 cặp, số nguyên tố → nhân với 223 rồi lấy dư là một hoán vị). */
const COMBOS = FIRST.flatMap((f) => SECOND.filter((x) => x !== f).map((x) => `${f} ${x}`));
/**
 * Cặp ghép trùng thương hiệu lớn có thật (Hòa Phát, Phúc Long, Thiên Long, Nam Long…) → không dùng,
 * thay bằng tên trong RESERVE. Công ty demo là hư cấu, không được trông như doanh nghiệp thật.
 */
export const REAL_BRANDS = new Set([
  'Hòa Phát', 'Phúc Long', 'Thiên Long', 'Nam Long', 'Bảo Tín', 'Sơn Hà', 'Minh Long', 'Đức Long', 'Hoàng Long', 'Hoàng Anh',
  'An Khang', 'Phú Thái', 'Thái Hà', 'Hồng Hà', 'Tâm Anh', 'Phong Vũ', 'Ánh Dương', 'Tân Long', 'Phú Long', 'Kim Long',
  'Thành Hưng', 'Bình Dương', 'Vĩnh Long', 'Trường Sơn', 'Hải Phát', 'Quang Anh', 'Ngọc Hà',
]);
const RESERVE = ['Lam Khê', 'Vân Khởi', 'Mộc An', 'Thanh Vân', 'Hạ Mi', 'Đông Phong', 'Bích Ngọc', 'Hiên Cát', 'Tùng Lâm', 'Cẩm Tú', 'Nhã Uyên', 'Thảo Nguyên', 'Mai Lâm', 'Hà Thanh', 'Vân Hồ', 'Lục Vân', 'Tuệ Minh', 'An Nhiên', 'Gia Hòa', 'Khánh Vân', 'Ngân Hà', 'Thạch Lam', 'Duy Tân', 'Mỹ Khê'];
const LATIN_INDUSTRIES = new Set(['tech', 'soft', 'media', 'fashion', 'interior', 'edu']);

const TYPES = ['Công ty Cổ phần', 'Công ty TNHH', 'Công ty TNHH', 'Công ty Cổ phần', 'Công ty TNHH MTV'];

/** Từ chỉ lĩnh vực, dùng để tách tên thương hiệu khỏi tên đầy đủ (vd khi vẽ logo). */
export const INDUSTRY_WORDS = INDUSTRIES.map((i) => i.word);

export type DemoCompany = { name: string; brand: string; domain: string; description: string };

/** Hồ sơ công ty demo thứ `index` (0, 1, 2…). Không trùng tên trong vài trăm công ty đầu. */
const industryOf = (i: number) => INDUSTRIES[(i * 7) % INDUSTRIES.length]!;
const comboOf = (i: number) => COMBOS[(i * 223) % COMBOS.length]!;
const isLatin = (i: number) => LATIN_INDUSTRIES.has(industryOf(i).domain) && i % 4 === 0;

export function demoCompany(index: number): DemoCompany {
  const industry = industryOf(index);
  const latin = isLatin(index);
  let latinOrdinal = 0;
  if (latin) for (let j = 0; j < index; j++) if (isLatin(j)) latinOrdinal += 1;
  const combo = comboOf(index);
  let reserveOrdinal = 0;
  if (!latin && REAL_BRANDS.has(combo)) for (let j = 0; j < index; j++) if (!isLatin(j) && REAL_BRANDS.has(comboOf(j))) reserveOrdinal += 1;
  const brand = latin ? LATIN[latinOrdinal % LATIN.length]! : REAL_BRANDS.has(combo) ? RESERVE[reserveOrdinal % RESERVE.length]! : combo;
  const type = TYPES[index % TYPES.length]!;
  const name = latin ? `${type} ${brand} Việt Nam` : `${type} ${industry.word} ${brand}`;
  const domain = `${toSlug(brand).replace(/-/g, '')}-${industry.domain}.vn`;
  const [h1, h2, h3] = industry.highlights;
  const founded = 2005 + ((index * 3) % 17);
  const description =
    `<p><strong>${name}</strong> được thành lập năm ${founded}, chuyên ${industry.intro}.</p>` +
    `<p>Chúng tôi tin rằng con người là tài sản lớn nhất, vì vậy luôn đầu tư vào môi trường làm việc minh bạch, ` +
    `ghi nhận đúng năng lực và tạo cơ hội phát triển lâu dài cho từng thành viên.</p>` +
    `<h3>Vì sao nên gia nhập ${brand}?</h3><ul><li>${h1}</li><li>${h2}</li><li>${h3}</li><li>Đóng BHXH, BHYT đầy đủ, 12 ngày phép năm</li></ul>`;
  return { name, brand, domain, description };
}

