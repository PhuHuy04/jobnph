import { paginate } from './paginate.js';

describe('paginate', () => {
  it('tính totalPages theo total và limit', () => {
    expect(paginate([1, 2], 45, { page: 2, limit: 20 }).meta).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
    });
  });

  it('total = 0 thì totalPages = 0', () => {
    expect(paginate([], 0, { page: 1, limit: 20 }).meta.totalPages).toBe(0);
  });

  it('giữ nguyên items', () => {
    expect(paginate(['a'], 1, { page: 1, limit: 20 }).items).toEqual(['a']);
  });
});
