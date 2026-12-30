// src/pages/dating/SpeedDatingPage.jsx
// Gated behind ComingSoonGate until multi-user live WebRTC lobby matching launches
import React from 'react';
import ComingSoonGate from '../../components/common/ComingSoonGate';

export default function SpeedDatingPage() {
  return (
    <ComingSoonGate
      icon="⚡"
      title="Speed Dating Video Rooms"
      subtitle="Live 3-minute 1-on-1 WebRTC video dates with real mutual-match reveals are coming soon. Swipe and match with real members in Discovery today!"
      ctaLabel="← Back to Dating Discovery"
      ctaPath="/dating"
    />
  );
}
