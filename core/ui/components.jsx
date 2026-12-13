import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from './i18n.jsx';

/* ---------------------------------------------------------------- icons */
const PATHS = {
  dashboard: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z',
  calendar: 'M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 9v-1a4 4 0 0 0-3-3.87M16 4.13A4 4 0 0 1 16 11.6',
  queue: 'M4 6h16M4 12h10M4 18h7',
  invoice: 'M6 3h9l4 4v14H6V3Zm3 7h7M9 14h7M9 17h4',
  bell: 'M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7M10.5 20a2 2 0 0 0 3 0',
  chart: 'M4 20V10m5 10V4m5 16v-7m5 7V8',
  tooth: 'M12 3c-2.5 0-3.5 1-5 1S4 3.4 4 6c0 2 .7 3 1.2 5 .4 1.6.3 3 .8 5 .4 1.6.7 5 2 5 1.2 0 1.4-2.4 1.8-4.4.3-1.5.6-2.6 2.2-2.6s1.9 1.1 2.2 2.6c.4 2 .6 4.4 1.8 4.4 1.3 0 1.6-3.4 2-5 .5-2 .4-3.4.8-5 .5-2 1.2-3 1.2-5 0-2.6-1.5-2-3-2s-2.5-1-5-1Z',
  pill: 'M10.5 20.5 3.5 13.5a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7ZM7 10l7 7',
  notes: 'M7 4h7l4 4v12H7V4Zm3 7h6M10 15h6',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a8 8 0 0 0-1.7-1L15.5 3h-4l-.4 2.1a8 8 0 0 0-1.7 1L7 5.1 5 8.5 7 10a8 8 0 0 0 0 2l-2 1.5 2 3.4 2.4-1a8 8 0 0 0 1.7 1l.4 2.1h4l.4-2.1a8 8 0 0 0 1.7-1l2.4 1 2-3.4-2-1.5c.06-.33.1-.66.1-1Z',
  logout: 'M15 17l5-5-5-5M20 12H9M12 4H5v16h7',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35',
  check: 'M4 12.5 9 17.5 20 6.5',
  x: 'M6 6l12 12M18 6 6 18',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M4 19h16',
  image: 'M4 5h16v14H4V5Zm0 10 5-5 4 4 3-3 4 4M8.5 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2',
  chair: 'M6 4v9h12V4M6 13v7m12-7v7M4 9h2m12 0h2',
  room: 'M4 20V7l8-3 8 3v13M9 20v-5h6v5',
  csv: 'M6 3h9l4 4v14H6V3Zm3 9h1m3 0h1m-5 4h1m3 0h1',
  pdf: 'M6 3h9l4 4v14H6V3Zm3 9h1.5a1.5 1.5 0 0 0 0-3H9v6m5-6v6m0-6h2a2 2 0 0 1 0 4h-2',
  sync: 'M20 11a8 8 0 0 0-14-4L4 9m0 4a8 8 0 0 0 14 4l2-2M4 4v5h5m11 11v-5h-5',
  lock: 'M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3',
  lang: 'M4 6h9M8.5 6c0 4-2 7-4.5 8m2-5c1 2.5 3 4 5 5m4-1 3-7 3 7m-5-2h4',
  edit: 'M4 20h4L19 9l-4-4L4 16v4Zm10-14 4 4',
  trash: 'M4 7h16M9 7V4h6v3m-7 0 1 13h6l1-13',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  card: 'M3 7h18v10H3V7Zm0 3h18',
  stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M4 3h4m4 0h4m-6 9v3a4 4 0 0 0 8 0v-2m0 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  send: 'M4 12 20 4l-6 16-3-6-7-2Z',
  alert: 'M12 3 2 20h20L12 3Zm0 5v6m0 3v.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8 8v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1',
};

export function Icon({ name, size = 18, style, className }) {
  const d = PATHS[name] || PATHS.sparkle;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/* --------------------------------------------------------------- toasts */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 3600);
  }, []);
  const api = useMemo(() => ({
    ok: (m) => push(m, 'ok'),
    err: (m) => push(m, 'err'),
  }), [push]);
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toast-wrap">
        {items.map((i) => (
          <div key={i.id} className={`toast ${i.kind}`}><span className="dot" />{i.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ------------------------------------------------------------- primitives */
export function Btn({ variant = '', size = '', icon, children, className = '', ...rest }) {
  const cls = ['btn', variant, size, icon && !children ? 'icon' : '', className].filter(Boolean).join(' ');
  return (
    <button className={cls} {...rest}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 14 : 16} /> : null}
      {children}
    </button>
  );
}

export function Card({ children, className = '', style }) {
  return <div className={`card ${className}`} style={style}>{children}</div>;
}

export function CardHead({ title, icon, right, sub }) {
  return (
    <div className="card-head">
      {icon ? <span style={{ color: 'var(--teal)' }}><Icon name={icon} size={17} /></span> : null}
      <div>
        <div className="card-title">{title}</div>
        {sub ? <div className="small muted">{sub}</div> : null}
      </div>
      <div className="spacer" />
      {right}
    </div>
  );
}

export function Stat({ label, value, icon, tint = 'var(--teal)', foot, testId }) {
  return (
    <div className="card stat" data-testid={testId}>
      <div className="stat-top">
        <div className="stat-ico" style={{ background: `${tint}1f`, color: tint }}><Icon name={icon} size={18} /></div>
        <div className="stat-label">{label}</div>
      </div>
      <div className="stat-value" style={{ color: 'var(--text)' }}>{value}</div>
      {foot ? <div className="stat-foot">{foot}</div> : null}
    </div>
  );
}

const STATUS = {
  booked: ['grey', 'محجوز'],
  arrived: ['sky', 'وصل'],
  waiting: ['amber', 'منتظر'],
  in_chair: ['teal', 'على الكرسي'],
  done: ['green', 'انتهى'],
  cancelled: ['rose', 'ملغي'],
  no_show: ['rose', 'لم يحضر'],
  unpaid: ['rose', 'غير مدفوع'],
  partial: ['amber', 'مدفوع جزئيًا'],
  paid: ['green', 'مدفوع'],
  void: ['grey', 'ملغي'],
  planned: ['grey', 'مخطط'],
  in_progress: ['amber', 'جاري'],
  open: ['teal', 'جاري'],
  closed: ['green', 'مغلق'],
  urgent: ['rose', 'عاجل'],
  normal: ['grey', 'عادي'],
};

export function StatusBadge({ status, text }) {
  const { t } = useI18n();
  const [variant, label] = STATUS[status] || ['grey', status];
  return <span className={`badge ${variant} dot`}>{text || t(label)}</span>;
}

export function Badge({ variant = 'grey', children, dot }) {
  return <span className={`badge ${variant}${dot ? ' dot' : ''}`}>{children}</span>;
}

export function Modal({ title, icon, onClose, children, footer, size = '' }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`modal ${size}`} role="dialog" aria-label={typeof title === 'string' ? title : 'dialog'}>
        <div className="modal-head">
          {icon ? <span style={{ color: 'var(--teal)' }}><Icon name={icon} size={18} /></span> : null}
          <div className="modal-title">{title}</div>
          <div className="spacer" />
          {onClose ? <Btn variant="ghost" size="sm" icon="x" onClick={onClose} aria-label="close" /> : null}
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <div className="field">
      {label ? <label>{label}</label> : null}
      {children}
      {hint ? <div className="tiny muted">{hint}</div> : null}
    </div>
  );
}

export function Input(props) { return <input className="input" {...props} />; }
export function Select({ children, ...props }) { return <select className="select" {...props}>{children}</select>; }
export function Textarea(props) { return <textarea className="textarea" {...props} />; }

export function Seg({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value} type="button" className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ text, icon = 'search' }) {
  return (
    <div className="empty">
      <div className="big"><Icon name={icon} size={28} /></div>
      {text}
    </div>
  );
}

export function Avatar({ name, size = 34, color }) {
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.36, color: color || 'var(--teal)' }}>
      {initials}
    </div>
  );
}

export function LangToggle() {
  const { lang, setLang } = useI18n();
  return (
    <button className="pill" style={{ cursor: 'pointer' }} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
      title="AR / EN" data-testid="lang-toggle">
      <Icon name="lang" size={14} />
      {lang === 'ar' ? 'English' : 'العربية'}
    </button>
  );
}

export function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(id);
  }, []);
  const p = (n) => String(n).padStart(2, '0');
  return (
    <span className="pill mono">
      <Icon name="clock" size={14} />
      {p(now.getHours())}:{p(now.getMinutes())}
    </span>
  );
}

/* ----------------------------------------------------------------- shell */
export function Shell({ brand, module, nav, active, onNav, user, onLogout, title, subtitle, actions, children, footer }) {
  const { t } = useI18n();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">ن</div>
          <div className="brand-text">
            <div className="name">{t('نور دنتال')}</div>
            <div className="sub">{module}</div>
          </div>
        </div>
        <nav className="nav">
          {nav.map((item) => (
            item.section ? <div key={item.section} className="nav-label">{t(item.section)}</div> : (
              <button key={item.key} className={`nav-item ${active === item.key ? 'active' : ''}`}
                onClick={() => onNav(item.key)} data-testid={`nav-${item.key}`}>
                <span className="ico"><Icon name={item.icon} size={18} /></span>
                {t(item.label)}
                {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
              </button>
            )
          ))}
        </nav>
        <div className="side-foot">
          <div className="user-chip">
            <Avatar name={user ? user.name_ar : '?'} color={user ? user.color : undefined} />
            <div style={{ minWidth: 0 }}>
              <div className="u-name">{user ? user.name_ar : ''}</div>
              <div className="u-role">{user ? (user.title_ar || user.role) : ''}</div>
            </div>
            <div className="spacer" />
            <Btn variant="ghost" size="sm" icon="logout" onClick={onLogout} title={t('تسجيل الخروج')} />
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div>
            <div className="page-title">{title}</div>
            {subtitle ? <div className="page-sub">{subtitle}</div> : null}
          </div>
          <div className="topbar-spacer" />
          {actions}
          <span className="pill"><span className="live-dot" />{t('مباشر')}</span>
          <Clock />
          <LangToggle />
        </header>
        <div className="content">{children}</div>
        {footer}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- login */
export function LoginScreen({ appName, appSub, role, accent = 'var(--teal)', onLogin }) {
  const { t } = useI18n();
  const [staff, setStaff] = useState([]);
  const [pick, setPick] = useState(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    window.noor.call('staff.list', {}).then((rows) => {
      const list = rows.filter((r) => r.role === role);
      setStaff(list);
      setPick(list[0] || null);
    });
  }, [role]);

  const submit = async (value) => {
    if (value.length < 4 || !pick) return;
    setBusy(true);
    try {
      const user = await window.noor.call('session.login', { role, pin: value, staffId: pick.id });
      onLogin(user);
    } catch (e) {
      setError(e.message);
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  const press = (k) => {
    setError('');
    if (k === 'del') { setPin((p) => p.slice(0, -1)); return; }
    if (k === 'ok') { submit(pin); return; }
    const next = (pin + k).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => submit(next), 90);
  };

  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="row" style={{ gap: 12 }}>
          <div className="brand-mark" style={{ width: 48, height: 48, borderRadius: 15, color: accent, borderColor: accent }}>
            ن
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 17 }}>{appName}</div>
            <div className="small muted">{appSub}</div>
          </div>
        </div>
        <div className="divider" />
        {staff.length > 1 ? (
          <>
            <div className="tiny muted" style={{ marginBottom: 6 }}>{t('الطبيب')}</div>
            <div className="role-pick">
              {staff.map((s) => (
                <button key={s.id} className={pick && pick.id === s.id ? 'on' : ''} onClick={() => { setPick(s); setPin(''); }}>
                  {s.name_ar}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="hstack">
            <Avatar name={pick ? pick.name_ar : ''} />
            <div>
              <div style={{ fontWeight: 600 }}>{pick ? pick.name_ar : ''}</div>
              <div className="tiny muted">{pick ? pick.title_ar : ''}</div>
            </div>
          </div>
        )}
        <div className="pin-dots">
          {[0, 1, 2, 3].map((i) => <div key={i} className={`pin-dot ${pin.length > i ? 'filled' : ''}`} />)}
        </div>
        <div style={{ minHeight: 18, textAlign: 'center' }} className="small">
          {error ? <span style={{ color: 'var(--rose)' }}>{error}</span> : <span className="muted">{busy ? '...' : t('أدخل الرقم السري')}</span>}
        </div>
        <div className="pin-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map((k) => (
            <button key={k} className="pin-key" onClick={() => press(k)} disabled={busy} data-testid={`pin-${k}`}>
              {k === 'del' ? '⌫' : k === 'ok' ? '↵' : k}
            </button>
          ))}
        </div>
        <div className="tiny muted" style={{ textAlign: 'center', marginTop: 14 }}>
          {t('الرقم السري التجريبي')}: {role === 'doctor' ? '2222 / 3333' : role === 'reception' ? '1111' : '4444'}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- data hook */
export function useApi(method, args, deps = [], { poll = 0 } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const argsRef = useRef(args);
  argsRef.current = args;

  const load = useCallback(async () => {
    try {
      const res = await window.noor.call(method, argsRef.current || {});
      setData(res);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [method]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    load();
    let id = null;
    if (poll) {
      id = setInterval(() => { if (alive) load(); }, poll);
    }
    return () => { alive = false; if (id) clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, poll, ...deps]);

  return { data, error, loading, reload: load };
}
