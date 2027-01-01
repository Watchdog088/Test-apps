// src/pages/menu/MenuPage.jsx — Flagship Modern Dark-Glass LynkApp Hub (/menu)
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@hooks/useAuth';
import MoreHubContent from '@components/layout/MoreHubContent';

export default function MenuPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  async function handleSignOut() {
    try {
      await logout();
      navigate('/login');
    } catch (e) {
      console.error('Logout error:', e);
    }
  }

  return (
    <div style={{
      background: 'var(--bg, #0b1120)', minHeight: '100%',
      paddingBottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
      color: '#f1f5f9',
    }}>
      <div style={{ maxWidth: '1080px', margin: '0 auto', padding: '18px 18px 0' }}>
        <div style={{ marginBottom: '16px' }}>
          <h1 style={{
            margin: 0, fontSize: '24px', fontWeight: 900, letterSpacing: '-0.02em',
            background: 'linear-gradient(135deg,#818cf8,#ec4899)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>⚡ LynkApp Hub</h1>
          <div style={{ fontSize: '12.5px', color: '#94a3b8', marginTop: '2px' }}>
            All features, studios, tools &amp; account settings
          </div>
        </div>
        <MoreHubContent
          onNavigate={(path, state) => navigate(path, state ? { state } : undefined)}
          onSignOut={handleSignOut}
        />
      </div>
    </div>
  );
}
