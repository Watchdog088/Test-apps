// src/pages/marketplace/CreateListingPage.jsx
// Standalone route wrapper for /marketplace/listing/create
import React from 'react';
import { useNavigate } from 'react-router-dom';
import CreateListingWizard from './CreateListingWizard';

export default function CreateListingPage() {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: '100dvh', background: '#0a0a18' }}>
      <CreateListingWizard
        open={true}
        onClose={() => navigate(-1)}
        onPublish={() => {}}
      />
    </div>
  );
}
