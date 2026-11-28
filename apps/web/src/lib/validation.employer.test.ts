import { describe, expect, it } from 'vitest';
import { companyFormSchema, jobFormSchema, lockReasonSchema, rejectReasonSchema } from './validation';

const today = '2026-11-28';
const valid = {
  categoryId: 20,
  title: 'Kế toán tổng hợp thuế',
  description: '<p>Mô tả công việc đủ dài để qua kiểm tra</p>',
  requirement: '',
  benefit: '',
  level: 'JUNIOR',
  experienceMin: 1,
  quantity: 2,
  salaryMin: 10_000_000,
  salaryMax: 15_000_000,
  salaryNegotiable: false,
  workType: 'FULL_TIME',
  qualification: '',
  workingTime: '',
  dueDate: '2026-12-20',
  locations: [{ provinceId: 1, address: '1 Láng Hạ' }],
  skillIds: [],
};
const issue = (r: ReturnType<ReturnType<typeof jobFormSchema>['safeParse']>, field: string) =>
  r.error?.issues.find((i) => i.path[0] === field)?.message;

describe('Form tin tuyển dụng — luật trùng backend', () => {
  it('hợp lệ', () => expect(jobFormSchema(today).safeParse(valid).success).toBe(true));
  it('hạn nộp = hôm nay → "Hạn nộp phải từ ngày mai"', () => {
    expect(issue(jobFormSchema(today).safeParse({ ...valid, dueDate: '2026-11-28' }), 'dueDate')).toBe('Hạn nộp phải từ ngày mai');
  });
  it('hạn nộp: 90 ngày được, 91 ngày không', () => {
    expect(jobFormSchema(today).safeParse({ ...valid, dueDate: '2027-02-26' }).success).toBe(true);
    expect(issue(jobFormSchema(today).safeParse({ ...valid, dueDate: '2027-02-27' }), 'dueDate')).toBe('Hạn nộp tối đa 90 ngày kể từ hôm nay');
  });
  it('sửa tin ĐANG ĐĂNG mà giữ nguyên hạn nộp cũ → không kiểm tra lại hạn (backend cũng vậy)', () => {
    expect(jobFormSchema(today, { originalDueDate: '2026-11-28' }).safeParse({ ...valid, dueDate: '2026-11-28' }).success).toBe(true);
  });
  it('lương tối thiểu > tối đa → lỗi ở salaryMax', () => {
    const r = jobFormSchema(today).safeParse({ ...valid, salaryMin: 20_000_000, salaryMax: 10_000_000 });
    expect(issue(r, 'salaryMax')).toBe('Lương tối thiểu phải nhỏ hơn hoặc bằng lương tối đa');
  });
  it('không nhập lương và không tick Thỏa thuận → lỗi', () => {
    const r = jobFormSchema(today).safeParse({ ...valid, salaryMin: '', salaryMax: '', salaryNegotiable: false });
    expect(issue(r, 'salaryMin')).toBe('Vui lòng nhập mức lương hoặc chọn Thỏa thuận');
  });
  it('tick Thỏa thuận → bỏ 2 ô lương khỏi dữ liệu gửi đi', () => {
    const r = jobFormSchema(today).safeParse({ ...valid, salaryNegotiable: true, salaryMin: 5, salaryMax: 1 });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ salaryNegotiable: true, salaryMin: undefined, salaryMax: undefined });
  });
  it('tiêu đề < 10 ký tự, mô tả rỗng, 0 nơi làm việc, 6 nơi làm việc → lỗi', () => {
    expect(issue(jobFormSchema(today).safeParse({ ...valid, title: 'Kế toán' }), 'title')).toBe('Tiêu đề từ 10 đến 150 ký tự');
    expect(issue(jobFormSchema(today).safeParse({ ...valid, description: '<p></p>' }), 'description')).toBe('Mô tả công việc từ 20 ký tự');
    expect(issue(jobFormSchema(today).safeParse({ ...valid, locations: [] }), 'locations')).toBe('Cần ít nhất 1 nơi làm việc');
    expect(issue(jobFormSchema(today).safeParse({ ...valid, locations: Array(6).fill(valid.locations[0]) }), 'locations')).toBe('Tối đa 5 nơi làm việc');
  });
});

describe('Form công ty và lý do', () => {
  const company = { taxCode: '0101234567', name: 'Công ty ABC', size: '', website: '', email: '', phone: '', description: '' };
  it('mã số thuế 10 hoặc 13 số', () => {
    expect(companyFormSchema.safeParse(company).success).toBe(true);
    expect(companyFormSchema.safeParse({ ...company, taxCode: '0101234567001' }).success).toBe(true);
    expect(companyFormSchema.safeParse({ ...company, taxCode: '01012345' }).error?.issues[0].message).toBe('Mã số thuế gồm 10 hoặc 13 chữ số');
  });
  it('website phải có http(s)://', () => {
    expect(companyFormSchema.safeParse({ ...company, website: 'abc.vn' }).error?.issues[0].message).toBe('Website phải bắt đầu bằng http:// hoặc https://');
  });
  it('lý do từ chối 10–500, lý do khóa 5–500 (sau khi trim)', () => {
    expect(rejectReasonSchema.safeParse('  ngắn  ').success).toBe(false);
    expect(rejectReasonSchema.safeParse('Thiếu giấy phép kinh doanh').success).toBe(true);
    expect(lockReasonSchema.safeParse('Spam').success).toBe(false);
    expect(lockReasonSchema.safeParse('Spam tin').success).toBe(true);
  });
});
