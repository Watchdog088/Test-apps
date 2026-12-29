// GamingPage.jsx — Gaming Hub (gated behind ComingSoonGate)
import React from 'react';
import ComingSoonGate from '@components/common/ComingSoonGate';

export default function GamingPage() {
  return (
    <ComingSoonGate
      featureName="Gaming Hub & Tournaments"
      icon="🎮"
      description="Game library sync, live leaderboards, and community tournaments are coming in a future update."
    />
  );
}
