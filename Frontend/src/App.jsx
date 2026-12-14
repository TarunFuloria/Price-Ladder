import React, { useState, useEffect } from 'react';
import { LocalDB, hashPassword, randomSalt } from './lib/db';
import { ToastProvider, useToast } from './components/UI';
import PricesPage from './pages/PricesPage';
import FormulaPage from './pages/FormulaPage';
import UsersPage from './pages/UsersPage';
import BackupPage from './pages/BackupPage';
import PrivacyPolicyModal from './components/PrivacyPolicyModal';
import './index.css';

const SESSION_KEY = 'priceLadderSession';

function Shell({ user, onLogout, onUpdateUser }) {
  const [tab, setTab] = useState('prices');
  const [showChangePw, setShowChangePw] = useState(false);
  const [showViewPrivacyModal, setShowViewPrivacyModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Check if user has already agreed (in DB user profile or in localStorage)
  const isAgreed = Boolean(
    user?.privacyPolicyAgreed ||
    (user?.email && localStorage.getItem(`privacyPolicyAgreed_${user.email}`) === 'true')
  );
  const [showPrivacyModal, setShowPrivacyModal] = useState(!isAgreed);

  useEffect(() => {
    const agreed = Boolean(
      user?.privacyPolicyAgreed ||
      (user?.email && localStorage.getItem(`privacyPolicyAgreed_${user.email}`) === 'true')
    );
    if (!agreed) {
      setShowPrivacyModal(true);
    }
  }, [user?.email, user?.privacyPolicyAgreed]);

  const isAdmin = user.role === 'admin';
  const toast = useToast();

  const handleAgreePrivacy = async () => {
    const now = new Date().toISOString();
    try {
      const userId = user.id;
      await LocalDB.collection('users').doc(userId).update({
        privacyPolicyAgreed: true,
        privacyPolicyAgreedAt: now
      });
      localStorage.setItem(`privacyPolicyAgreed_${user.email}`, 'true');
      if (onUpdateUser) {
        onUpdateUser(prev => ({
          ...prev,
          privacyPolicyAgreed: true,
          privacyPolicyAgreedAt: now
        }));
      }
      setShowPrivacyModal(false);
      toast('Privacy policy accepted.', 'success');
    } catch (err) {
      // Fallback: even if network has a hiccup, record in localStorage
      localStorage.setItem(`privacyPolicyAgreed_${user.email}`, 'true');
      setShowPrivacyModal(false);
      toast('Privacy policy accepted.', 'success');
    }
  };

  const handleChangePw = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cur = fd.get('current');
    const next = fd.get('newPw');
    
    if (!next || next.length < 6) return toast('New password needs at least 6 characters.', 'error');
    
    const snap = await LocalDB.collection('users').doc(user.id).get();
    const u = snap.data();
    const curHash = await hashPassword(cur, u.salt);
    if (curHash !== u.passwordHash) return toast('Current password is wrong.', 'error');
    
    const salt = randomSalt();
    const passwordHash = await hashPassword(next, salt);
    await LocalDB.collection('users').doc(user.id).update({ salt, passwordHash });
    toast('Password updated.', 'success');
    setShowChangePw(false);
  };

  return (
    <div className="app">
      <div className="topbar">
        <div className="brand"><span className="brand-mark">PL</span> Price Ladder</div>
        <div className="topbar-mobile-right">
          <span className={`role-badge ${isAdmin ? 'badge-admin' : ''}`}>{isAdmin ? 'Admin' : 'Team'}</span>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle account menu"
            onClick={() => setMobileMenuOpen(prev => !prev)}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
        {isAdmin && (
          <div className="tabs">
            <div className={`tab ${tab === 'prices' ? 'active' : ''}`} onClick={() => { setTab('prices'); setMobileMenuOpen(false); }}>Price List</div>
            <div className={`tab ${tab === 'users' ? 'active' : ''}`} onClick={() => { setTab('users'); setMobileMenuOpen(false); }}>Manage Users</div>
            <div className={`tab ${tab === 'formula' ? 'active' : ''}`} onClick={() => { setTab('formula'); setMobileMenuOpen(false); }}>Formula & Items</div>
            <div className={`tab ${tab === 'backup' ? 'active' : ''}`} onClick={() => { setTab('backup'); setMobileMenuOpen(false); }}>Backup & Restore</div>
          </div>
        )}
        <div className="spacer"></div>
        <div className={`who ${mobileMenuOpen ? 'open' : ''}`}>
          <span className={`role-badge desktop-role-badge ${isAdmin ? 'badge-admin' : ''}`}>{isAdmin ? 'Admin' : 'Team'}</span>
          <span className="who-name">{user.name}</span>
          <div className="who-actions">
            <button className="link-btn" onClick={() => { setShowChangePw(true); setMobileMenuOpen(false); }}>Change password</button>
            <button className="link-btn" onClick={() => { setShowViewPrivacyModal(true); setMobileMenuOpen(false); }}>Privacy Policy</button>
            <button className="btn btn-ghost btn-sm" onClick={onLogout}>Log out</button>
          </div>
        </div>
      </div>
      <div className="content">
        {tab === 'prices' && <PricesPage role={user.role} />}
        {tab === 'users' && isAdmin && <UsersPage currentUser={user} />}
        {tab === 'formula' && isAdmin && <FormulaPage />}
        {tab === 'backup' && isAdmin && <BackupPage />}
      </div>
      
      {showChangePw && (
        <div className="modal-overlay" onClick={(e) => e.target.className === 'modal-overlay' && setShowChangePw(false)}>
          <div className="modal">
            <h3>Change your password</h3>
            <p className="hint">Signed in as {user.email}</p>
            <form onSubmit={handleChangePw}>
              <div className="field"><label>Current password</label><input name="current" type="password" required /></div>
              <div className="field"><label>New password</label><input name="newPw" type="password" minLength="6" required /></div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowChangePw(false)}>Cancel</button>
                <button type="submit" className="btn">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Privacy Policy modal on login until accepted */}
      <PrivacyPolicyModal
        isOpen={showPrivacyModal}
        isMandatory={true}
        onAgree={handleAgreePrivacy}
        onLogout={onLogout}
      />

      {/* Voluntary view Privacy Policy modal */}
      <PrivacyPolicyModal
        isOpen={showViewPrivacyModal}
        isMandatory={false}
        onClose={() => setShowViewPrivacyModal(false)}
        agreedAt={user.privacyPolicyAgreedAt}
      />
    </div>
  );
}

function AuthWall({ onLogin }) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await LocalDB.collection('users').limit(1).get();
        if (!active) return;
        if (snap.empty) {
          setNeedsSetup(true);
        } else {
          setNeedsSetup(false);
          const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
          if (session?.id || session?.email) {
            let uSnap = session.id ? await LocalDB.collection('users').doc(session.id).get() : null;
            if (!uSnap?.exists && session.email) {
              const byEmail = await LocalDB.collection('users').where('email', '==', session.email).limit(1).get();
              if (!byEmail.empty) uSnap = byEmail.docs[0];
            }
            if (active && uSnap?.exists) {
              const loggedInUser = { id: uSnap.id, ...uSnap.data() };
              localStorage.setItem(SESSION_KEY, JSON.stringify({ id: loggedInUser.id, email: loggedInUser.email }));
              onLogin(loggedInUser);
            }
          }
        }
        if (active) setLoadError('');
      } catch (err) {
        if (active) setLoadError(err?.message || 'Unable to reach the backend server.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [onLogin, retryCount]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError('');
    setRetryCount(c => c + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = fd.get('email').trim().toLowerCase();
    const pw = fd.get('password');

    try {
      if (needsSetup) {
        if (pw !== fd.get('password2')) return toast('Passwords do not match', 'error');
        const salt = randomSalt();
        const passwordHash = await hashPassword(pw, salt);
        const userPayload = { email, name: fd.get('name').trim(), role: 'admin', salt, passwordHash, createdAt: new Date().toISOString() };
        const docRef = await LocalDB.collection('users').add(userPayload);
        const user = { id: docRef.id, ...userPayload };
        await LocalDB.doc('config/formula').set({ pct1: 0, pct2: 0, pctFloor: 0, currency: '₹' });
        localStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, email: user.email }));
        onLogin(user);
        toast('Admin created', 'success');
      } else {
        const snap = await LocalDB.collection('users').where('email', '==', email).limit(1).get();
        if (snap.empty) return toast('No account found', 'error');
        const uDoc = snap.docs[0];
        const u = { id: uDoc.id, ...uDoc.data() };
        const hash = await hashPassword(pw, u.salt);
        if (hash !== u.passwordHash) return toast('Wrong password', 'error');
        localStorage.setItem(SESSION_KEY, JSON.stringify({ id: u.id, email: u.email }));
        onLogin(u);
      }
    } catch (err) {
      toast(err?.message || 'Unable to complete request.', 'error');
    }
  };

  if (loading) return <div className="center-screen"><div className="fatal"><h1>Loading...</h1></div></div>;
  if (loadError) {
    return (
      <div className="center-screen">
        <div className="fatal">
          <h1>Connection Error</h1>
          <p>{loadError}</p>
          <button className="btn" onClick={handleRetry}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="center-screen">
      <div className="auth-card">
        <h1>{needsSetup ? 'Create Admin' : 'Sign In'}</h1>
        <form onSubmit={handleSubmit}>
          {needsSetup && <div className="field"><label>Name</label><input name="name" required /></div>}
          <div className="field"><label>Email</label><input name="email" type="email" required /></div>
          <div className="field"><label>Password</label><input name="password" type="password" required /></div>
          {needsSetup && <div className="field"><label>Confirm</label><input name="password2" type="password" required /></div>}
          <button className="btn btn-block" type="submit">{needsSetup ? 'Setup' : 'Login'}</button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  
  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <ToastProvider>
      {user ? <Shell user={user} onLogout={handleLogout} onUpdateUser={setUser} /> : <AuthWall onLogin={setUser} />}
    </ToastProvider>
  );
}