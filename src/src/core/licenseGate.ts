/**
 * Feature gate reserved for the optional Pro Party Pack (v1.1+).
 *
 * v1.0 ships 100% free: FREE_LAUNCH = true means every gate below is open and
 * no paywall UI is shown anywhere. Flip FREE_LAUNCH to false in v1.1+ and wire
 * a real entitlement check (Microsoft Store add-on) into `setProEntitlement`.
 */
export const FREE_LAUNCH = true;

export const PRO_FEATURES = {
  unlimitedPets: 'unlimitedPets',
  packExport: 'packExport',
  partyToys: 'partyToys',
  agentRouting: 'agentRouting',
} as const;

export type ProFeature = (typeof PRO_FEATURES)[keyof typeof PRO_FEATURES];

export const FREE_PET_LIMIT = 3;

let proEntitlement = false;

/** Called by the store add-on bridge in v1.1+. No-op in v1.0. */
export function setProEntitlement(owned: boolean): void {
  proEntitlement = owned;
}

export function isProUnlocked(): boolean {
  return FREE_LAUNCH || proEntitlement;
}

export function canUse(feature: ProFeature): boolean {
  if (FREE_LAUNCH) return true;
  if (feature === PRO_FEATURES.unlimitedPets) return proEntitlement;
  return proEntitlement;
}

export function petLimit(): number {
  return isProUnlocked() ? Infinity : FREE_PET_LIMIT;
}
