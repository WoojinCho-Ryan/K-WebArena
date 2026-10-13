import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function LoginModal({ onClose }) {
  const { login } = useAuth();
  const [mb_id, setMbId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await login(mb_id, password);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 8, padding: 30, width: 320, boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}>
        <h2 style={{ marginBottom: 20, color: '#c62917', textAlign: 'center' }}>로그인</h2>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <input
              type="text"
              placeholder="아이디"
              value={mb_id}
              onChange={e => setMbId(e.target.value)}
              autoComplete="username"
              style={{ width: '100%', padding: '10px', border: '1px solid #ddd', borderRadius: 4, boxSizing: 'border-box', fontSize: 14 }}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <input
              type="password"
              placeholder="비밀번호"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              style={{ width: '100%', padding: '10px', border: '1px solid #ddd', borderRadius: 4, boxSizing: 'border-box', fontSize: 14 }}
            />
          </div>
          {error && <p style={{ color: 'red', fontSize: 13, marginBottom: 10 }}>{error}</p>}
          <button type="submit" style={{ width: '100%', padding: 10, background: '#c62917', color: '#fff', border: 'none', borderRadius: 4, fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>
            로그인
          </button>
        </form>
        <button onClick={onClose} style={{ marginTop: 12, width: '100%', padding: 8, background: '#eee', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
          취소
        </button>
      </div>
    </div>
  );
}

function Header() {
  const { user, logout } = useAuth();
  const [showLogin, setShowLogin] = useState(false);

  return (
    <>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
      <div id="hd">
        <div id="hd_wrapper">
          <div id="logo">
            <Link to="/">에브리타임</Link>
          </div>

          <ul className="hd_login">
            {user ? (
              <>
                <li><span style={{ fontSize: 13, color: '#c62917', fontWeight: 'bold' }}>{user.nickname}</span></li>
                <li><a href="#!" onClick={e => { e.preventDefault(); logout(); }}>로그아웃</a></li>
              </>
            ) : (
              <li><a href="#!" onClick={e => { e.preventDefault(); setShowLogin(true); }}>로그인</a></li>
            )}
          </ul>
        </div>
      </div>
      <nav id="gnb">
        <div className="gnb_wrap">
          <ul id="gnb_1dul">
            <li><Link to="/">시간표</Link></li>
          </ul>
        </div>
      </nav>
    </>
  );
}

export default Header;
