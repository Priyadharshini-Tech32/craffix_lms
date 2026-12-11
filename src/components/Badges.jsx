import React from 'react';

export function StatusBadge({ status }) {
  if (status === 'approved') return <span className="badge badge-green">Approved</span>;
  if (status === 'rejected') return <span className="badge badge-red">Rejected</span>;
  return <span className="badge badge-amber">Pending Approval</span>;
}

export function CertBadge({ status }) {
  if (status === 'issued') return <span className="badge badge-green">Issued &amp; Verified</span>;
  if (status === 'pending_admin') return <span className="badge badge-blue">Pending Admin Sign-Off</span>;
  return <span className="badge badge-amber">Pending Mentor Review</span>;
}
