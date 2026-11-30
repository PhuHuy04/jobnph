import { Link } from 'react-router';
import { LegalLayout, LegalSection } from './legal-layout';

/** /dieu-khoan-su-dung */
export function TermsPage() {
  return (
    <LegalLayout title="Điều khoản sử dụng" updated="30/11/2026">
      <p>
        JobNPH là <strong>dự án học tập</strong>, không phải dịch vụ tuyển dụng thương mại. Tên công ty, tin tuyển dụng và
        hồ sơ trong dữ liệu mẫu đều là giả lập. Khi tạo tài khoản, bạn đồng ý với các điều khoản dưới đây và{' '}
        <Link to="/chinh-sach-bao-mat" className="text-brand-700 underline">Chính sách bảo mật</Link>.
      </p>

      <LegalSection title="1. Tài khoản">
        <ul>
          <li>Bạn chịu trách nhiệm giữ bí mật mật khẩu và mọi hoạt động dưới tài khoản của mình.</li>
          <li>Thông tin đăng ký (email, tên, thông tin công ty) phải là của bạn hoặc doanh nghiệp bạn được phép đại diện.</li>
          <li>Tài khoản demo công khai chỉ để xem thử; một số chức năng bị khóa.</li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Nội dung bị cấm">
        <ul>
          <li>Tin tuyển dụng lừa đảo, thu phí ứng viên, đa cấp, việc làm trái pháp luật.</li>
          <li>Nội dung phân biệt đối xử (giới tính, tuổi, vùng miền, tôn giáo...), xúc phạm, quấy rối.</li>
          <li>Đăng dữ liệu cá nhân của người khác khi chưa được đồng ý.</li>
          <li>Spam, cào dữ liệu tự động, tấn công hoặc tìm cách vượt qua giới hạn của hệ thống.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Kiểm duyệt">
        <p>
          Công ty và tin tuyển dụng phải được quản trị viên duyệt trước khi hiển thị. Quản trị viên có thể ẩn đánh giá, từ
          chối tin, khóa tài khoản vi phạm; khóa tài khoản sẽ đăng xuất mọi phiên ngay lập tức.
        </p>
      </LegalSection>

      <LegalSection title="4. Giới hạn trách nhiệm">
        <p>
          Dịch vụ được cung cấp &quot;nguyên trạng&quot; cho mục đích học tập và trình diễn, có thể gián đoạn hoặc bị đặt lại dữ liệu
          mẫu. Không dùng JobNPH cho quyết định tuyển dụng thật.
        </p>
      </LegalSection>

      <LegalSection title="5. Chấm dứt">
        <p>
          Bạn có thể xóa tài khoản bất cứ lúc nào trong trang <em>Tài khoản &amp; dữ liệu</em>. Điều khoản có thể được cập nhật; ngày
          cập nhật ghi ở đầu trang.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
