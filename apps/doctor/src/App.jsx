import React, { useState } from 'react';
import { I18nProvider, useI18n } from '@core/ui/i18n.jsx';
import { ToastProvider, Shell, LoginScreen, useApi } from '@core/ui/components.jsx';
import Today from './screens/Today.jsx';
import Chair from './screens/Chair.jsx';
import Odontogram from './screens/Odontogram.jsx';
import Plan from './screens/Plan.jsx';
import Prescription from './screens/Prescription.jsx';
import Gallery from './screens/Gallery.jsx';
import Notes from './screens/Notes.jsx';

const TITLES = {
  today: ['لوحة اليوم', 'مواعيدك النهاردة واللي جاي على الكرسي'],
  chair: ['الكرسي', 'شاشة الطبيب — الحالة والأشعة والملاحظات'],
  odontogram: ['خريطة الأسنان', 'تحديد حالة كل سن على حدة'],
  plan: ['خطة العلاج', 'الإجراءات والأسعار وخطة الجلسات'],
  rx: ['الروشتة', 'كتابة وطباعة الروشتة'],
  gallery: ['الأشعة والصور', 'أشعة المريض والصور الإكلينيكية'],
  notes: ['ملاحظات المساعدة', 'اللي وصل من شاشة المساعد'],
};

function Doctor() {
  const { t } = useI18n();
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('noor.doctor.user');
    return saved ? JSON.parse(saved) : null;
  });
  const [nav, setNav] = useState('today');
  const [sel, setSel] = useState(null); // { patientId, patientName, patientCode, visitId }
  const { data: notes } = useApi('notes.list', { unseenOnly: true }, [], { poll: 6000 });

  const login = (u) => { localStorage.setItem('noor.doctor.user', JSON.stringify(u)); setUser(u); };
  const logout = () => { localStorage.removeItem('noor.doctor.user'); setUser(null); setSel(null); };

  if (!user) {
    return <LoginScreen appName="نور دنتال — الكرسي" appSub="شاشة الطبيب · Chairside" role="doctor" onLogin={login} />;
  }

  const go = (key) => setNav(key);
  const navItems = [
    { section: 'العيادة' },
    { key: 'today', label: 'لوحة اليوم', icon: 'dashboard' },
    { key: 'chair', label: 'الكرسي', icon: 'chair' },
    { section: 'الملف الطبي' },
    { key: 'odontogram', label: 'خريطة الأسنان', icon: 'tooth' },
    { key: 'plan', label: 'خطة العلاج', icon: 'notes' },
    { key: 'rx', label: 'الروشتة', icon: 'pill' },
    { key: 'gallery', label: 'الأشعة والصور', icon: 'image' },
    { section: 'التواصل' },
    { key: 'notes', label: 'ملاحظات المساعدة', icon: 'bell', badge: notes && notes.length ? notes.length : null },
  ];
  const [title, sub] = TITLES[nav] || TITLES.today;
  const needsPatient = ['odontogram', 'plan', 'rx', 'gallery'].includes(nav);

  const screens = {
    today: <Today user={user} sel={sel} setSel={setSel} go={go} />,
    chair: <Chair user={user} sel={sel} setSel={setSel} go={go} />,
    odontogram: <Odontogram user={user} sel={sel} />,
    plan: <Plan user={user} sel={sel} />,
    rx: <Prescription user={user} sel={sel} />,
    gallery: <Gallery user={user} sel={sel} />,
    notes: <Notes user={user} sel={sel} />,
  };

  return (
    <Shell brand="chairside" module={t('الكرسي')} nav={navItems} active={nav} onNav={go}
      user={user} onLogout={logout} title={t(title)} subtitle={t(sub)}>
      {sel ? (
        <div className="row wrap" style={{ marginBottom: 14, gap: 10 }}>
          <span className="badge teal dot">{t('المريض')}: {sel.patientName}</span>
          <span className="badge grey">{sel.patientCode}</span>
          {sel.visitId ? <span className="badge amber">{t('زيارة مفتوحة')}</span> : <span className="badge grey">{t('بدون زيارة')}</span>}
          <div className="spacer" />
        </div>
      ) : null}
      {needsPatient && !sel ? (
        <div className="card" style={{ padding: 34, textAlign: 'center' }}>
          <div className="muted">{t('اختار مريض من لوحة اليوم أو من شاشة الكرسي الأول')}</div>
        </div>
      ) : (screens[nav] || screens.today)}
    </Shell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <Doctor />
      </ToastProvider>
    </I18nProvider>
  );
}
