// src/config/staffRoles.js
// Centralized Role-Based Access Control (RBAC) for LynkApp Staff & Admin Teams

export const STAFF_ROLES = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin',
    badge: '👑 SUPER ADMIN',
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.16)',
    desc: 'Full platform access including Team & Staff Onboarding, Billing, Moderation & Audit Logs',
    sections: [
      'overview', 'team', 'marketing', 'finance', 'analytics',
      'users', 'kyc', 'verification', 'reports', 'content',
      'streams', 'payouts', 'announcements', 'beta-feedback',
    ],
  },
  marketing: {
    id: 'marketing',
    label: 'Marketing',
    badge: '📣 MARKETING',
    color: '#ec4899',
    bg: 'rgba(236,72,153,0.16)',
    desc: 'Ad Campaigns, Referral Growth, Global Announcements & Platform Analytics',
    sections: ['overview', 'marketing', 'analytics', 'announcements'],
  },
  support: {
    id: 'support',
    label: 'Support',
    badge: '🎧 SUPPORT',
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.16)',
    desc: 'Support Tickets / Feedback, Seller KYC, Verification Badges & User Assistance',
    sections: ['overview', 'beta-feedback', 'users', 'kyc', 'verification'],
  },
  moderator: {
    id: 'moderator',
    label: 'Trust & Safety',
    badge: '🛡️ MODERATOR',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.16)',
    desc: 'Reports Queue, Flagged Content Moderation, Live Stream Kill-Switch & User Suspensions',
    sections: ['overview', 'reports', 'content', 'streams', 'users'],
  },
  finance: {
    id: 'finance',
    label: 'Finance',
    badge: '💰 FINANCE',
    color: '#10b981',
    bg: 'rgba(16,185,129,0.16)',
    desc: 'Revenue Ledger (Marketplace GMV, Ad Revenue, Premium Subs), Creator Payouts & Analytics',
    sections: ['overview', 'finance', 'payouts', 'analytics'],
  },
};

export const ASSIGNABLE_STAFF_ROLES = ['marketing', 'support', 'moderator', 'finance', 'super_admin'];

/**
 * Resolve normalized staff role from Firestore userProfile (or null for regular users).
 * Preserves full backward compatibility with existing `isAdmin: true` / `role: 'admin'`.
 */
export function getStaffRole(userProfile) {
  if (!userProfile) return null;
  const raw = String(userProfile.staffRole || userProfile.role || '').toLowerCase();
  if (raw === 'super_admin' || raw === 'admin' || userProfile.isAdmin === true) return 'super_admin';
  if (STAFF_ROLES[raw]) return raw;
  return null;
}

export function isStaffMember(userProfile) {
  return Boolean(getStaffRole(userProfile));
}

export function isSuperAdmin(userProfile) {
  return getStaffRole(userProfile) === 'super_admin';
}

export function canAccessAdminSection(userProfile, section = 'overview') {
  const role = getStaffRole(userProfile);
  if (!role) return false;
  if (role === 'super_admin') return true;
  return STAFF_ROLES[role]?.sections?.includes(section) ?? false;
}
