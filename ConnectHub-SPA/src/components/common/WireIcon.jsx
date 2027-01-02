// src/components/common/WireIcon.jsx
// Pure see-through 1.5px wireframe SVG icons (Option 1 + Option 5 Adaptive Glow)
import React from 'react';
import { WIRE_PATHS } from './wireIconPaths';

export const EMOJI_TO_WIRE = {
  '🏠': 'home', '➕': 'plus', '✏️': 'edit', '✍️': 'edit', '🗑️': 'trash',
  '❤️': 'heart', '💚': 'heart', '💛': 'heart', '💘': 'heart', '💕': 'heart', '💞': 'heart',
  '💬': 'chat', '💭': 'chat', '📤': 'share', '↗️': 'share', '📨': 'send', '📩': 'send',
  '🔍': 'search', '🔎': 'search', '🎛️': 'sliders', '⚙️': 'settings', '🛠️': 'settings',
  '🗺️': 'map', '📍': 'pin', '🧭': 'map', '📹': 'video', '🎥': 'video',
  '📷': 'camera', '📸': 'camera', '🎙️': 'mic', '🎤': 'mic',
  '🔴': 'live', '📡': 'live', '📺': 'tv', '🔥': 'flame', '✨': 'sparkles',
  '⭐': 'star', '🌟': 'star', '🔖': 'bookmark', '🔔': 'bell', '🔕': 'bell',
  '👤': 'user', '👥': 'users', '👫': 'users', '🧑‍🤝‍🧑': 'users', '🤝': 'users',
  '🛡️': 'shield', '🛒': 'cart', '🛍️': 'bag', '🏷️': 'tag',
  '💳': 'wallet', '💰': 'dollar', '💵': 'dollar', '🪙': 'dollar',
  '📊': 'chart', '📈': 'chart', '📅': 'calendar', '📆': 'calendar',
  '⏱️': 'clock', '⏰': 'clock', '🕒': 'clock', '🌍': 'globe', '🌎': 'globe', '🌐': 'globe',
  '🔒': 'lock', '🔐': 'lock', '🔑': 'lock', '🔗': 'link',
  '🔄': 'refresh', '🔁': 'refresh', '↺': 'refresh', '↩️': 'refresh',
  '✅': 'checkCircle', '✓': 'check', '✔': 'check', '❌': 'x', '✕': 'x',
  '📋': 'copy', '⬇️': 'download', '📣': 'megaphone', '📢': 'megaphone',
  '▶️': 'play', '▶': 'play', '⏹️': 'stop', '✂️': 'scissors',
  '🎬': 'film', '🎞️': 'film', '📼': 'film', '📰': 'news', '📖': 'book', '📜': 'book',
  '📧': 'mail', '✉️': 'mail', '📞': 'phone', '⚡': 'zap',
  '🏆': 'award', '🏅': 'award', '🎁': 'gift', '🎉': 'sparkles',
  '🚪': 'logout', '👁️': 'eye', '👁': 'eye', '🚀': 'rocket',
  '📦': 'box', '🗄️': 'box', '🚚': 'truck', '💼': 'briefcase',
  '🎨': 'palette', '❓': 'help', '⚠️': 'alert', '🚫': 'ban', '⛔': 'ban',
  '🎵': 'music', '🎶': 'music', '🎮': 'gamepad', '🥽': 'vr',
  '🧪': 'flask', '🔬': 'flask', '👑': 'crown', '💪': 'dumbbell',
  '🏛️': 'landmark', '🗂️': 'folder', '📁': 'folder', '💻': 'code',
  '📱': 'smartphone', '💡': 'bulb', '🎭': 'grid', '⛶': 'grid',
};

export function resolveWireName(nameOrEmoji) {
  if (!nameOrEmoji) return 'sparkles';
  if (WIRE_PATHS[nameOrEmoji]) return nameOrEmoji;
  const clean = String(nameOrEmoji).trim();
  if (EMOJI_TO_WIRE[clean]) return EMOJI_TO_WIRE[clean];
  const noVs = clean.replace(/\uFE0F/g, '');
  if (EMOJI_TO_WIRE[noVs]) return EMOJI_TO_WIRE[noVs];
  return 'sparkles';
}

export default function WireIcon({ name, emoji, size = 16, strokeWidth = 1.5, className = '', style }) {
  const key = resolveWireName(name || emoji);
  const inner = WIRE_PATHS[key] || WIRE_PATHS.sparkles;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`lynk-wire-icon ${className}`.trim()}
      style={{ display: 'inline-block', verticalAlign: '-0.18em', flexShrink: 0, ...style }}
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  );
}
