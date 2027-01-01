// Shared navigation metadata for MoreDrawer (AppShell) & MenuPage (/menu)

export const FEATURED_BENTO = [
  {
    icon: '🔴', label: 'LynkApp Studios', sub: 'Live streams & clips', path: '/live',
    grad: 'linear-gradient(135deg, rgba(239,68,68,0.26), rgba(236,72,153,0.18))',
    border: 'rgba(239,68,68,0.4)', accent: '#fca5a5',
  },
  {
    icon: '🎬', label: 'Media Center', sub: 'Live news & videos', path: '/media',
    grad: 'linear-gradient(135deg, rgba(6,182,212,0.24), rgba(99,102,241,0.18))',
    border: 'rgba(6,182,212,0.4)', accent: '#67e8f9',
  },
  {
    icon: '📣', label: 'Soapbox', sub: 'Real-time posts & Lynks', path: '/soapbox',
    grad: 'linear-gradient(135deg, rgba(99,102,241,0.28), rgba(168,85,247,0.2))',
    border: 'rgba(129,140,248,0.45)', accent: '#c7d2fe',
  },
  {
    icon: '🛍️', label: 'Marketplace', sub: 'Local & shipped deals', path: '/marketplace',
    grad: 'linear-gradient(135deg, rgba(16,185,129,0.24), rgba(20,184,166,0.16))',
    border: 'rgba(16,185,129,0.4)', accent: '#6ee7b7',
  },
];

export const MORE_SECTIONS = [
  {
    label: 'Discover & Community',
    items: [
      { icon: '📅', label: 'Events & Activities', desc: 'Meetups & local spots', path: '/events', tint: '#3b82f6' },
      { icon: '👥', label: 'Groups',              desc: 'Communities & clubs',   path: '/groups', tint: '#8b5cf6' },
      { icon: '❤️', label: 'LynkApp Dating',      desc: 'Match & speed date',    path: '/dating', tint: '#ec4899' },
      { icon: '🔥', label: 'Trending',            desc: 'What’s hot right now',  path: '/trending', tint: '#f97316' },
      { icon: '🔍', label: 'Search & Explore',    desc: 'People, tags & posts',  path: '/search', tint: '#06b6d4' },
      { icon: '📖', label: 'Stories',             desc: '24h photo & video',     path: '/stories', tint: '#a855f7' },
    ],
  },
  {
    label: 'You & Connections',
    items: [
      { icon: '👫', label: 'Friends',         desc: 'Connections & requests', path: '/friends', tint: '#10b981' },
      { icon: '🔔', label: 'Notifications',   desc: 'Alerts & activity',      path: '/notifications', tint: '#ef4444', badgeKey: 'unreadNotifications' },
      { icon: '🔖', label: 'Saved',           desc: 'Bookmarked posts',       path: '/saved', tint: '#f59e0b' },
      { icon: '💳', label: 'Wallet & Coins',  desc: 'Balance & gifts',        path: '/wallet', tint: '#14b8a6' },
      { icon: '⭐', label: 'LynkApp Premium', desc: 'Unlock VIP perks',       path: '/premium', tint: '#eab308', highlight: true },
    ],
  },
  {
    label: 'Create & Business',
    items: [
      { icon: '🎨', label: 'Creator Studio', desc: 'Analytics & monetization', path: '/creator', tint: '#ec4899' },
      { icon: '💼', label: 'Business Tools', desc: 'Pages, ads & insights',    path: '/business', tint: '#6366f1' },
      { icon: '📹', label: 'Video & Calls',  desc: 'HD meetings & voice',      path: '/videocalls', tint: '#0ea5e9' },
    ],
  },
  {
    label: 'Account & Support',
    items: [
      { icon: '⚙️', label: 'Settings & Privacy', desc: 'Security & preferences', path: '/settings', tint: '#94a3b8' },
      { icon: '❓', label: 'Help & Support',     desc: 'FAQs & feedback',        path: '/help', tint: '#64748b' },
    ],
  },
];

export const LABS_ITEMS = [
  { icon: '🎵', label: 'Music Player', desc: 'Playlists & radio', path: '/music' },
  { icon: '🎮', label: 'Gaming Hub',   desc: 'Play & leaderboards', path: '/gaming' },
  { icon: '🥽', label: 'AR / VR',      desc: 'Camera & lenses', path: '/arvr' },
];
