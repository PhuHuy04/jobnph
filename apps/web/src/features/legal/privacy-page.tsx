import { Link } from 'react-router';
import { LegalLayout, LegalSection } from './legal-layout';

export const PRIVACY_UPDATED = '30/11/2026';

/** /chinh-sach-bao-mat — mô tả ĐÚNG cách hệ thống đang xử lý dữ liệu (cập nhật khi tính năng thay đổi). */
export function PrivacyPage() {
  return (
    <LegalLayout title="Chính sách bảo mật" updated={PRIVACY_UPDATED}>
      <p>
        JobNPH là <strong>dự án học tập</strong> (bài cuối khóa Fullstack F8), mô phỏng một nền tảng tuyển dụng. Trang này
        giải thích dữ liệu cá nhân nào được thu thập, dùng để làm gì, ai xem được và bạn có những quyền gì theo Luật Bảo
        vệ dữ liệu cá nhân số 91/2025/QH15.
      </p>

      <LegalSection title="1. Dữ liệu chúng tôi thu thập">
        <ul>
          <li><strong>Tài khoản:</strong> họ tên, email, mật khẩu (chỉ lưu dạng băm bcrypt, không ai đọc được), vai trò.</li>
          <li><strong>Hồ sơ ứng viên</strong> (bạn tự nhập, đều không bắt buộc): số điện thoại, giới tính, ngày sinh, ảnh đại diện, địa chỉ, kinh nghiệm, mức lương mong muốn.</li>
          <li><strong>CV</strong> bạn tải lên hoặc tạo online, thư giới thiệu khi ứng tuyển.</li>
          <li><strong>Hoạt động:</strong> việc đã ứng tuyển, đã lưu, công ty theo dõi, đánh giá công ty, thông báo.</li>
          <li><strong>Nhà tuyển dụng:</strong> thông tin công ty (mã số thuế, địa chỉ, website...) — là thông tin doanh nghiệp công khai.</li>
          <li><strong>Kỹ thuật:</strong> địa chỉ IP và trình duyệt của phiên đăng nhập (để phát hiện đăng nhập bất thường, chống dò mật khẩu), nhật ký máy chủ.</li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Mục đích sử dụng">
        <ul>
          <li>Cung cấp chức năng tìm việc, ứng tuyển, đăng tin và quản lý hồ sơ ứng tuyển.</li>
          <li>Gửi email cần thiết: xác minh email, đặt lại mật khẩu, thông báo trạng thái hồ sơ.</li>
          <li>Bảo vệ tài khoản và hệ thống: chống spam, chống dò mật khẩu, khắc phục lỗi.</li>
        </ul>
        <p>Không bán, không cho thuê, không dùng dữ liệu của bạn để quảng cáo. Không có công cụ theo dõi hay quảng cáo của bên thứ ba.</p>
      </LegalSection>

      <LegalSection title="3. Ai xem được dữ liệu của bạn">
        <ul>
          <li><strong>Nhà tuyển dụng</strong> chỉ xem được CV, thư giới thiệu và thông tin liên hệ của bạn <strong>khi bạn ứng tuyển</strong> vào tin của họ.</li>
          <li><strong>Đánh giá công ty</strong> hiển thị công khai; nếu chọn &quot;ẩn danh&quot; thì tên bạn không hiện.</li>
          <li><strong>Quản trị viên</strong> xem được thông tin cần thiết để duyệt công ty, duyệt tin, xử lý vi phạm.</li>
          <li>Bên xử lý kỹ thuật: máy chủ Oracle Cloud (lưu trữ, sao lưu), Gmail (gửi email); dịch vụ ghi lỗi Sentry nếu được bật — chỉ nhận thông tin lỗi kỹ thuật, đã gỡ dữ liệu cá nhân.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Bảo vệ dữ liệu">
        <ul>
          <li>Kết nối luôn qua HTTPS. Mật khẩu băm bcrypt. Phiên đăng nhập dùng cookie <code>httpOnly</code> (mã độc trên trang không đọc được).</li>
          <li>CV chỉ tải được qua API có kiểm tra quyền, không có đường dẫn công khai.</li>
          <li>Cơ sở dữ liệu không mở ra Internet. Bản sao lưu được mã hóa AES-256 trước khi lưu ra ngoài máy chủ.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Cookie">
        <p>
          Chỉ dùng <strong>một cookie cần thiết</strong> để giữ đăng nhập (<code>refresh_token</code>, httpOnly, 7 ngày). Không có cookie
          quảng cáo hay phân tích hành vi, nên không cần hộp thoại đồng ý cookie.
        </p>
      </LegalSection>

      <LegalSection title="6. Thời gian lưu trữ">
        <ul>
          <li>Dữ liệu được giữ khi tài khoản còn hoạt động.</li>
          <li>Khi bạn xóa tài khoản, dữ liệu cá nhân bị xóa hoặc ẩn danh ngay lập tức. Bản sao lưu mã hóa cũ tự hết hạn sau tối đa 30 ngày.</li>
          <li>Nhật ký máy chủ xoay vòng theo dung lượng (vài ngày đến vài tuần).</li>
        </ul>
      </LegalSection>

      <LegalSection title="7. Quyền của bạn">
        <ul>
          <li><strong>Xem và sửa:</strong> trong trang Hồ sơ, CV, Việc đã ứng tuyển.</li>
          <li><strong>Tải dữ liệu:</strong> trang <em>Tài khoản &amp; dữ liệu</em> → &quot;Tải dữ liệu (JSON)&quot;.</li>
          <li><strong>Xóa:</strong> trang <em>Tài khoản &amp; dữ liệu</em> → &quot;Xóa tài khoản&quot; (cần mật khẩu, có hiệu lực ngay).</li>
          <li><strong>Rút lại đồng ý / phản đối xử lý / khiếu nại:</strong> liên hệ theo mục 8.</li>
        </ul>
        <p>
          Đã đăng nhập? Mở <Link to="/ung-vien/tai-khoan" className="text-brand-700 underline">Tài khoản &amp; dữ liệu</Link> (ứng viên) hoặc{' '}
          <Link to="/nha-tuyen-dung/tai-khoan" className="text-brand-700 underline">Tài khoản &amp; dữ liệu</Link> (nhà tuyển dụng).
        </p>
      </LegalSection>

      <LegalSection title="8. Liên hệ">
        <p>
          Câu hỏi về dữ liệu cá nhân: tạo issue tại{' '}
          <a href="https://github.com/PhuHuy04/jobnph" className="text-brand-700 underline" target="_blank" rel="noreferrer">
            github.com/PhuHuy04/jobnph
          </a>{' '}
          (không đăng thông tin cá nhân trong issue công khai — chỉ cần mô tả yêu cầu, chúng tôi sẽ liên hệ lại).
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
