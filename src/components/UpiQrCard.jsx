import React from 'react';

export function UpiQrCard({ upiQr }) {
  if (upiQr) {
    return (
      <div style={{ background: '#FFFFFF', padding: 10, border: '2px solid #CBD5E1', borderRadius: 12, display: 'inline-block' }}>
        <img src={upiQr} alt="UPI QR" style={{ maxWidth: 180, maxHeight: 180, display: 'block', margin: '0 auto', borderRadius: 6 }} />
        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#059669', marginTop: 6 }}>Scan &amp; Pay via UPI</div>
      </div>
    );
  }

  return (
    <div style={{ background: '#FFFFFF', padding: 12, border: '2px solid #0F172A', borderRadius: 12, display: 'inline-block', textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.06)' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
        SCAN &amp; PAY VIA ANY UPI APP
      </div>
      <svg width="170" height="170" viewBox="0 0 180 180" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="180" height="180" fill="#FFFFFF" />
        <rect x="15" y="15" width="40" height="40" rx="4" fill="#0F172A" />
        <rect x="21" y="21" width="28" height="28" fill="#FFFFFF" />
        <rect x="27" y="27" width="16" height="16" fill="#0F172A" />

        <rect x="125" y="15" width="40" height="40" rx="4" fill="#0F172A" />
        <rect x="131" y="21" width="28" height="28" fill="#FFFFFF" />
        <rect x="137" y="27" width="16" height="16" fill="#0F172A" />

        <rect x="15" y="125" width="40" height="40" rx="4" fill="#0F172A" />
        <rect x="21" y="131" width="28" height="28" fill="#FFFFFF" />
        <rect x="27" y="137" width="16" height="16" fill="#0F172A" />

        <rect x="65" y="20" width="8" height="8" fill="#0F172A" />
        <rect x="80" y="20" width="16" height="8" fill="#0F172A" />
        <rect x="105" y="20" width="8" height="8" fill="#0F172A" />
        <rect x="65" y="35" width="24" height="8" fill="#0F172A" />
        <rect x="98" y="35" width="16" height="8" fill="#0F172A" />
        <rect x="65" y="50" width="8" height="16" fill="#0F172A" />
        <rect x="82" y="50" width="16" height="8" fill="#0F172A" />
        <rect x="105" y="50" width="8" height="8" fill="#0F172A" />

        <rect x="20" y="65" width="8" height="16" fill="#0F172A" />
        <rect x="35" y="72" width="16" height="8" fill="#0F172A" />
        <rect x="60" y="65" width="8" height="8" fill="#0F172A" />
        <rect x="75" y="70" width="30" height="8" fill="#0F172A" />
        <rect x="115" y="65" width="8" height="16" fill="#0F172A" />
        <rect x="135" y="70" width="25" height="8" fill="#0F172A" />

        <rect x="20" y="90" width="24" height="8" fill="#0F172A" />
        <rect x="52" y="85" width="16" height="16" fill="#0F172A" />
        <rect x="112" y="85" width="16" height="16" fill="#0F172A" />
        <rect x="135" y="90" width="25" height="8" fill="#0F172A" />

        <rect x="20" y="110" width="8" height="8" fill="#0F172A" />
        <rect x="35" y="105" width="16" height="12" fill="#0F172A" />
        <rect x="65" y="110" width="14" height="8" fill="#0F172A" />
        <rect x="90" y="105" width="16" height="16" fill="#0F172A" />
        <rect x="115" y="110" width="8" height="8" fill="#0F172A" />
        <rect x="135" y="105" width="16" height="12" fill="#0F172A" />

        <rect x="65" y="130" width="16" height="8" fill="#0F172A" />
        <rect x="90" y="130" width="8" height="16" fill="#0F172A" />
        <rect x="105" y="125" width="16" height="8" fill="#0F172A" />
        <rect x="130" y="130" width="20" height="8" fill="#0F172A" />

        <rect x="65" y="145" width="8" height="16" fill="#0F172A" />
        <rect x="80" y="152" width="24" height="8" fill="#0F172A" />
        <rect x="112" y="145" width="16" height="8" fill="#0F172A" />
        <rect x="135" y="148" width="25" height="12" fill="#0F172A" />

        <rect x="68" y="70" width="44" height="40" rx="6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
        <text x="90" y="88" fontFamily="sans-serif" fontSize="11" fontWeight="900" fill="#0F172A" textAnchor="middle">
          UPI
        </text>
        <text x="90" y="100" fontFamily="sans-serif" fontSize="8" fontWeight="700" fill="#059669" textAnchor="middle">
          PAY
        </text>
      </svg>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#059669', marginTop: 6 }}>
        GPay &middot; PhonePe &middot; Paytm &middot; BHIM
      </div>
    </div>
  );
}
