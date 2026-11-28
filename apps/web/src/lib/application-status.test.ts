import { describe, expect, it } from 'vitest';
import { canWithdraw } from './application-status';

describe('Ứng viên rút hồ sơ (spec §7.4: trước OFFERED)', () => {
  it.each(['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW'] as const)('%s → được rút', (s) => expect(canWithdraw(s)).toBe(true));
  it.each(['OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'] as const)('%s → không được rút', (s) => expect(canWithdraw(s)).toBe(false));
});
