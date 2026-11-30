import type { AppProfile } from '../src/config/app-profile';

export function resolveAppProfile(environment: string, requested?: string): AppProfile;
export function validateProfileRoutes(profile: AppProfile): void;
