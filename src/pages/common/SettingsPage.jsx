import React, { useState } from 'react';
import { useLms } from '../../context/LmsContext';

export function SettingsPage() {
  const { currentUser, updateProfile, mutateState, showAlert } = useLms();
  const isAdmin = currentUser.role === 'admin';
  const isMentor = currentUser.role === 'mentor';
  const isStudent = currentUser.role === 'student';

  const [name, setName] = useState(currentUser.name || '');
  const [expertise, setExpertise] = useState(currentUser.expertise || '');
  const [linkedin, setLinkedin] = useState(currentUser.linkedin || '');
  const [bio, setBio] = useState(currentUser.bio || '');
  const [hackerrank, setHackerrank] = useState(currentUser.hackerrank || '');
  const [leetcode, setLeetcode] = useState(currentUser.leetcode || '');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [restoring, setRestoring] = useState(false);

  const handleRestoreBackupFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await mutateState(
        '/api/auth/restore-backup',
        { method: 'POST', body: { backup } },
        null
      );
      showAlert(
        res?.restoredCount > 0
          ? `Restored ${res.restoredCount} item(s) safely without deleting existing data.`
          : 'Backup checked: all items already exist in database.',
        res?.restoredCount > 0 ? 'success' : 'info'
      );
    } catch (err) {
      showAlert(err.message || 'Could not parse or restore backup JSON file.', 'danger');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPass || confirmPass || currentPass) {
      if (newPass.length < 6) {
        showAlert('New password must be at least 6 characters long.', 'danger');
        return;
      }
      if (newPass !== confirmPass) {
        showAlert('New password and confirmation do not match.', 'danger');
        return;
      }
    }

    await updateProfile({
      name: name.trim() || currentUser.name,
      ...(isMentor ? { expertise: expertise.trim(), linkedin: linkedin.trim() } : {}),
      ...(isStudent
        ? {
            bio: bio.trim(),
            linkedin: linkedin.trim(),
            hackerrank: hackerrank.trim(),
            leetcode: leetcode.trim(),
          }
        : {}),
      ...(newPass ? { currentPassword: currentPass, newPassword: newPass } : {}),
    });

    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
    setSaveStatus('Saved successfully!');
    setTimeout(() => setSaveStatus(''), 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 650 }}>
    <div className="card">
      <div className="card-header">
        <div>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Account &amp; Profile Settings</h2>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
            Update your profile details, personal bio, professional URLs, and security credentials.
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 6 }}>
        <div className="form-grid-2">
          <label>
            Full Name
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your full name" />
          </label>
          <label>
            Email Address
            <input type="email" value={currentUser.email || ''} disabled style={{ background: '#F1F5F9', color: '#64748B' }} />
          </label>
        </div>

        <div className="form-grid-2">
          <label>
            Account Role
            <input type="text" value={(currentUser.role || '').toUpperCase()} disabled style={{ background: '#F1F5F9', color: '#64748B' }} />
          </label>
          {isMentor ? (
            <label>
              Expertise Domain
              <input
                type="text"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
                placeholder="e.g. Full Stack Web Engineering"
              />
            </label>
          ) : (
            <div />
          )}
        </div>

        {isMentor && (
          <div>
            <label>
              LinkedIn Profile URL
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/yourprofile"
              />
            </label>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
              Your LinkedIn handle will be linked on the webinars and masterclasses you host.
            </div>
          </div>
        )}

        {isStudent && (
          <>
            <div>
              <label>
                Bio / About Me
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell recruiters about yourself, passion, and career aspirations..."
                />
              </label>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                This bio auto-populates as your pitch note when applying for internship openings.
              </div>
            </div>

            <div className="form-grid-2">
              <label>
                LinkedIn Profile URL
                <input
                  type="url"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                />
              </label>
              <label>
                HackerRank Profile URL / Handle
                <input
                  type="text"
                  value={hackerrank}
                  onChange={(e) => setHackerrank(e.target.value)}
                  placeholder="https://hackerrank.com/username"
                />
              </label>
            </div>

            <div>
              <label>
                LeetCode Profile URL / Handle
                <input
                  type="text"
                  value={leetcode}
                  onChange={(e) => setLeetcode(e.target.value)}
                  placeholder="https://leetcode.com/username"
                />
              </label>
            </div>
          </>
        )}

        <div style={{ borderTop: '1px solid var(--line)', marginTop: 8, paddingTop: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3, color: 'var(--text)' }}>Security &amp; Password</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
            Leave blank if you do not wish to change your password.
          </div>

          <div className="form-grid-2">
            <label>
              Current Password
              <input
                type="password"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                placeholder="Enter current password"
              />
            </label>
            <label>
              New Password (min 6 characters)
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="At least 6 characters"
              />
            </label>
          </div>
          <div style={{ marginTop: 10 }}>
            <label>
              Confirm New Password
              <input
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Re-enter new password"
              />
            </label>
          </div>
        </div>

        <div style={{ marginTop: 10, display: 'flex', gap: 12, alignItems: 'center' }}>
          <button type="submit" className="btn btn-sm" style={{ fontWeight: 600, padding: '9px 20px' }}>
            Save Profile Settings
          </button>
          {saveStatus && <span style={{ fontSize: 12.5, fontWeight: 600, color: '#059669' }}>{saveStatus}</span>}
        </div>
      </form>
    </div>

    {isAdmin && (
      <div className="card">
        <div className="card-header">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Data Protection, Backup &amp; Restore</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              All data is persisted in MongoDB (compatible with MongoDB Compass and MongoDB Atlas). Restores only merge missing records and never delete existing data.
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
          <a href="/api/auth/backup" download className="btn btn-sm" style={{ textDecoration: 'none' }}>
            Download JSON Backup
          </a>
          <label className="btn-secondary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', margin: 0 }}>
            {restoring ? 'Restoring...' : 'Restore From JSON File'}
            <input type="file" accept=".json,application/json" onChange={handleRestoreBackupFile} style={{ display: 'none' }} disabled={restoring} />
          </label>
        </div>
      </div>
    )}
    </div>
  );
}
