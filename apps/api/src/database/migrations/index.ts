import { InitExtensionsAndLocations1732770000000 } from './1732770000000-InitExtensionsAndLocations.js';
import { Auth1732770100000 } from './1732770100000-Auth.js';
import { CategoriesSkills1732770200000 } from './1732770200000-CategoriesSkills.js';
import { CandidateProfiles1732770300000 } from './1732770300000-CandidateProfiles.js';
import { Cvs1732770400000 } from './1732770400000-Cvs.js';
import { Companies1732770500000 } from './1732770500000-Companies.js';
import { Jobs1732770600000 } from './1732770600000-Jobs.js';
import { ApplicationsNotifications1732770700000 } from './1732770700000-ApplicationsNotifications.js';
import { SavedJobs1732770800000 } from './1732770800000-SavedJobs.js';
import { RefreshRevokeReason1732770900000 } from './1732770900000-RefreshRevokeReason.js';
import { Layer21732771000000 } from './1732771000000-Layer2.js';

// Danh sách migration theo thứ tự thời gian (ESM không quét thư mục bằng glob được).
export const migrations: Function[] = [
  InitExtensionsAndLocations1732770000000,
  Auth1732770100000,
  CategoriesSkills1732770200000,
  CandidateProfiles1732770300000,
  Cvs1732770400000,
  Companies1732770500000,
  Jobs1732770600000,
  ApplicationsNotifications1732770700000,
  SavedJobs1732770800000,
  RefreshRevokeReason1732770900000,
  Layer21732771000000,
];
