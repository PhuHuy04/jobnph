import type { AddressBody } from '@/api/endpoints/types';

export type AddressDraft = { provinceId?: number; wardId?: number; addressDetail: string };
export const emptyAddress = (): AddressDraft => ({ addressDetail: '' });
export const toAddressBody = (a: AddressDraft): AddressBody => ({ provinceId: a.provinceId!, wardId: a.wardId, addressDetail: a.addressDetail.trim() });
