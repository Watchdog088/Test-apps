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
      'overview', 'dev', 'hr', 'team', 'marketing', 'finance', 'analytics',
      'users', 'kyc', 'verification', 'reports', 'content',
      'streams', 'payouts', 'announcements', 'beta-feedback',
    ],
  },
  developer: {
    id: 'developer',
    label: 'Developer',
    badge: '💻 DEVELOPER',
    color: '#06b6d4',
    bg: 'rgba(6,182,212,0.16)',
    desc: 'Dev Sandbox, Staging Feature Flags, Safe UI/Config Studio & Release Proposals (Requires CEO Approval to Deploy)',
    sections: ['overview', 'dev', 'hr', 'analytics'],
  },
  hr: {
    id: 'hr',
    label: 'HR / People Ops',
    badge: '🧑‍🤝‍🧑 HEAD OF HR',
    color: '#a855f7',
    bg: 'rgba(168,85,247,0.16)',
    desc: 'Staff Onboarding, @lynkapp.net Work Emails, Employee Directory & Timesheet Approvals',
    sections: ['overview', 'hr', 'team', 'users', 'announcements'],
  },
  marketing: {
    id: 'marketing',
    label: 'Marketing',
    badge: '📣 MARKETING',
    color: '#ec4899',
    bg: 'rgba(236,72,153,0.16)',
    desc: 'Ad Campaigns, Referral Growth, Global Announcements & Platform Analytics',
    sections: ['overview', 'hr', 'marketing', 'analytics', 'announcements'],
  },
  support: {
    id: 'support',
    label: 'Support',
    badge: '🎧 SUPPORT',
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.16)',
    desc: 'Support Tickets / Feedback, Seller KYC, Verification Badges & User Assistance',
    sections: ['overview', 'hr', 'beta-feedback', 'users', 'kyc', 'verification'],
  },
  moderator: {
    id: 'moderator',
    label: 'Trust & Safety',
    badge: '🛡️ MODERATOR',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.16)',
    desc: 'Reports Queue, Flagged Content Moderation, Live Stream Kill-Switch & User Suspensions',
    sections: ['overview', 'hr', 'reports', 'content', 'streams', 'users'],
  },
  finance: {
    id: 'finance',
    label: 'Finance',
    badge: '💰 FINANCE',
    color: '#10b981',
    bg: 'rgba(16,185,129,0.16)',
    desc: 'Revenue Ledger (Marketplace GMV, Ad Revenue, Premium Subs), Creator Payouts & Analytics',
    sections: ['overview', 'hr', 'finance', 'payouts', 'analytics'],
  },
};

export const ASSIGNABLE_STAFF_ROLES = ['developer', 'hr', 'marketing', 'support', 'moderator', 'finance', 'super_admin'];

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

export function isHRManager(userProfile) {
  const r = getStaffRole(userProfile);
  return r === 'super_admin' || r === 'hr' || userProfile?.isHeadOfHR === true;
}

export function canAccessAdminSection(userProfile, section = 'overview') {
  const role = getStaffRole(userProfile);
  if (!role) return false;
  if (role === 'super_admin') return true;
  return STAFF_ROLES[role]?.sections?.includes(section) ?? false;
}
