import { createAvatar } from '@dicebear/core';
import * as avataaars from '@dicebear/avataaars';

/**
 * Ảnh đại diện minh họa (DiceBear "Avataaars" của Pablo Stanley — dùng tự do cả mục đích thương mại).
 * Giới hạn lựa chọn cho hợp hồ sơ xin việc: tóc đen/nâu, da sáng–ngăm, trang phục công sở,
 * gương mặt tự nhiên (không lè lưỡi, nháy mắt, kính râm…). Kiểu tóc theo giới tính.
 */
export type AvatarGender = 'MALE' | 'FEMALE' | 'OTHER';

const MALE_TOPS = ['shortFlat', 'shortRound', 'shortWaved', 'theCaesar', 'theCaesarAndSidePart', 'shortCurly'];
const FEMALE_TOPS = ['bob', 'bun', 'straight01', 'straight02', 'straightAndStrand', 'longButNotTooLong', 'curvy', 'miaWallace'];
const BACKGROUNDS = ['dbeafe', 'e0e7ff', 'fce7f3', 'dcfce7', 'fef3c7', 'e0f2fe', 'ede9fe', 'ffedd5'];

export const AVATARS_PER_GENDER = 40;

export function avatarSvg(gender: AvatarGender, n: number): string {
  const female = gender === 'FEMALE' || (gender === 'OTHER' && n % 2 === 1);
  return createAvatar(avataaars, {
    seed: `jobnph-${gender}-${n}`,
    size: 256,
    backgroundColor: BACKGROUNDS,
    backgroundType: ['solid'],
    skinColor: ['ffdbb4', 'edb98a', 'd08b5b'],
    hairColor: ['2c1b18', '4a312c', '724133'],
    top: (female ? FEMALE_TOPS : MALE_TOPS) as never,
    topProbability: 100,
    clothing: ['blazerAndShirt', 'blazerAndSweater', 'collarAndSweater', 'shirtCrewNeck', 'shirtVNeck'] as never,
    clothesColor: ['262e33', '25557c', '3c4f5c', '5199e4', '929598', 'e6e6e6', 'ffffff'],
    eyes: ['default', 'happy', 'squint'] as never,
    eyebrows: ['default', 'defaultNatural', 'flatNatural', 'raisedExcitedNatural'] as never,
    mouth: ['smile', 'default', 'twinkle', 'serious'] as never,
    accessories: ['prescription01', 'prescription02', 'round'] as never,
    accessoriesColor: ['262e33', '3c4f5c', '929598'],
    accessoriesProbability: 18,
    facialHair: ['beardLight'] as never,
    facialHairProbability: female ? 0 : 10,
    facialHairColor: ['2c1b18', '4a312c'],
  }).toString();
}
