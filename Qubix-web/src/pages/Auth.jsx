import React, { useState } from 'react';
import '../styles/flow.css';
import { api } from '../api/index.js';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import { isValidVnPhone, VN_PHONE_ERROR } from '../lib/format.js';
import { Field } from '../components/ui/common.jsx';

const safeRedirect = (value) => (value && value.startsWith('/') && !value.startsWith('//') ? value : '/');

function Card({ title, subtitle, children }) {
  return (
    <main className="flow-page auth-page">
      <div className="auth-card">
        <h1>{title}</h1>
        {subtitle && <p className="auth-sub">{subtitle}</p>}
        {children}
      </div>
    </main>
  );
}

export function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const redirect = safeRedirect(sp.get('redirect'));
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={redirect} />;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form);
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Đăng nhập" subtitle="Đăng nhập để thanh toán và theo dõi đơn hàng.">
      <form onSubmit={submit} noValidate>
        {error && <p className="notice error-notice" role="alert">{error}</p>}
        <Field label="Email" htmlFor="l-email">
          <input id="l-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Mật khẩu" htmlFor="l-pass">
          <input id="l-pass" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button type="submit" className="primary block" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
      </form>
      <p className="auth-links">
        <Link to="/quen-mat-khau">Quên mật khẩu?</Link>
        <span>Chưa có tài khoản? <Link to={`/dang-ky?redirect=${encodeURIComponent(redirect)}`}>Đăng ký</Link></span>
      </p>
    </Card>
  );
}

export function Register() {
  const { register, user } = useAuth();
  const { config } = useCatalog();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const redirect = safeRedirect(sp.get('redirect'));
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={redirect} />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Vui lòng nhập họ tên.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Email chưa đúng định dạng.';
    if (form.phone.trim() && !isValidVnPhone(form.phone)) next.phone = VN_PHONE_ERROR;
    if (form.password.length < config.minPasswordLength) next.password = `Mật khẩu cần tối thiểu ${config.minPasswordLength} ký tự.`;
    if (form.confirm !== form.password) next.confirm = 'Mật khẩu nhập lại chưa khớp.';
    setErrors(next);
    setMessage('');
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await register({ fullName: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim() || undefined, password: form.password });
      navigate(redirect, { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Tạo tài khoản" subtitle="Chỉ mất một phút. Bạn cần tài khoản để đặt hàng.">
      <form onSubmit={submit} noValidate>
        {message && <p className="notice error-notice" role="alert">{message}</p>}
        <Field label="Họ tên" htmlFor="r-name" error={errors.fullName}><input id="r-name" autoComplete="name" value={form.fullName} onChange={set('fullName')} /></Field>
        <Field label="Email" htmlFor="r-email" error={errors.email}><input id="r-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Số điện thoại (không bắt buộc)" htmlFor="r-phone" error={errors.phone}><input id="r-phone" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Mật khẩu" htmlFor="r-pass" error={errors.password} hint={`Tối thiểu ${config.minPasswordLength} ký tự.`}><input id="r-pass" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} /></Field>
        <Field label="Nhập lại mật khẩu" htmlFor="r-confirm" error={errors.confirm}><input id="r-confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></Field>
        <button type="submit" className="primary block" disabled={busy}>{busy ? 'Đang tạo tài khoản…' : 'Đăng ký'}</button>
      </form>
      <p className="auth-links"><span>Đã có tài khoản? <Link to={`/dang-nhap?redirect=${encodeURIComponent(redirect)}`}>Đăng nhập</Link></span></p>
    </Card>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setResult(await api.auth.forgotPassword(email.trim()));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Quên mật khẩu" subtitle="Nhập email đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.">
      {result ? (
        <div className="notice" role="status">
          <p>{result.message}</p>
          {result.mockResetLink && <p className="mock-hint">Chế độ dữ liệu mẫu, không gửi email thật. <Link to={result.mockResetLink}>Mở liên kết đặt lại</Link></p>}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <p className="notice error-notice" role="alert">{error}</p>}
          <Field label="Email" htmlFor="f-email"><input id="f-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button type="submit" className="primary block" disabled={busy || !email.trim()}>{busy ? 'Đang gửi…' : 'Gửi liên kết'}</button>
        </form>
      )}
      <p className="auth-links"><Link to="/dang-nhap">Quay lại đăng nhập</Link></p>
    </Card>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams();
  const token = sp.get('token') || '';
  const { config } = useCatalog();
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (pw.length < config.minPasswordLength) next.newPassword = `Mật khẩu cần tối thiểu ${config.minPasswordLength} ký tự.`;
    if (confirm !== pw) next.confirm = 'Mật khẩu nhập lại chưa khớp.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await api.auth.resetPassword({ token, newPassword: pw });
      setDone(true);
      setTimeout(() => navigate('/dang-nhap', { replace: true }), 1800);
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };
  if (!token) return <Card title="Liên kết không hợp lệ"><p>Liên kết đặt lại mật khẩu thiếu mã xác thực. Hãy yêu cầu liên kết mới.</p><Link className="primary block" to="/quen-mat-khau">Yêu cầu liên kết mới</Link></Card>;
  return (
    <Card title="Đặt lại mật khẩu">
      {done ? (
        <p className="notice" role="status">Đã đặt lại mật khẩu. Đang chuyển tới trang đăng nhập…</p>
      ) : (
        <form onSubmit={submit} noValidate>
          {message && <p className="notice error-notice" role="alert">{message}</p>}
          <Field label="Mật khẩu mới" htmlFor="p-new" error={errors.newPassword}><input id="p-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Nhập lại mật khẩu mới" htmlFor="p-confirm" error={errors.confirm}><input id="p-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <button type="submit" className="primary block" disabled={busy}>{busy ? 'Đang lưu…' : 'Đặt lại mật khẩu'}</button>
        </form>
      )}
    </Card>
  );
}
