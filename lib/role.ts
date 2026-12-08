'use client';

// Which side of the app this device last chose on the first screen. This only decides where
// the app takes you; officer access is still checked by the database on sign-in.

export type Role = 'citizen' | 'officer';

const ROLE_KEY = 'sevak.role';
const WARD_KEY = 'sevak.officerWard';

export function setRole(role: Role) {
  try {
    window.localStorage.setItem(ROLE_KEY, role);
  } catch {
    /* storage blocked: the choice just isn't remembered */
  }
}

export function getRole(): Role | null {
  try {
    const value = window.localStorage.getItem(ROLE_KEY);
    return value === 'citizen' || value === 'officer' ? value : null;
  } catch {
    return null;
  }
}

/** The ward an officer last filtered the dashboard to (0 = all wards). */
export function getOfficerWard(): number {
  try {
    const n = parseInt(window.localStorage.getItem(WARD_KEY) ?? '0', 10);
    return n >= 0 && n <= 31 ? n : 0;
  } catch {
    return 0;
  }
}

export function setOfficerWard(ward: number) {
  try {
    window.localStorage.setItem(WARD_KEY, String(ward));
  } catch {
    /* ignore */
  }
}
