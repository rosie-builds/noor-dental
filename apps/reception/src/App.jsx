import React, { useState } from 'react';
import { I18nProvider, useI18n } from '@core/ui/i18n.jsx';
import { ToastProvider, Shell, LoginScreen, useApi } from '@core/ui/components.jsx';
import Dashboard from './screens/Dashboard.jsx';
import Schedule from './screens/Schedule.jsx';
import Patients from './screens/Patients.jsx';
import Queue from './screens/Queue.jsx';
import Billing from './screens/Billing.jsx';
import { Reminders, Reports } from './screens/More.jsx';

const TITLES = {
  dashboard: ['لوحة اليوم', 'نظرة سريعة على مواعيد النهاردة والطابور والتحصيل'],
  schedule: ['المواعيد', 'حجز ومتابعة مواعيد العيادة'],
  patients: ['المرضى', 'ملفات المرضى والتاريخ المرضي'],
  queue: ['طابور الانتظار', 'اللي مستني واللي على الكرسي — يتحدث تلقائيًا'],
  billing: ['الفواتير والمدفوعات', 'تحصيل وطباعة إيصالات'],
  reminders: ['تذكيرات المواعيد', 'إرسال تذكير واتساب للمرضى'],
  reports: ['التقارير', 'تقرير يوم العمل وتصدير PDF و CSV'],
};

function Reception() {
  const { t } = useI18n();
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('noor.reception.user');
    return saved ? JSON.parse(saved) : null;
  });
  const [nav, setNav] = useState('dashboard');
  const [params, setParams] = useState({});
  const { data: queue } = useApi('appointments.queue', {}, [], { poll: 5000 });

  const login = (u) => { localStorage.setItem('noor.reception.user', JSON.stringify(u)); setUser(u); };
  const logout = () => { localStorage.removeItem('noor.reception.user'); setUser(null); };

  if (!user) {
    return <LoginScreen appName="نور دنتال — الاستقبال" appSub="برنامج موظف الاستقبال · Reception"
      role="reception" onLogin={login} />;
  }

  const go = (key, p) => { setNav(key); setParams(p || {}); };
  const navItems = [
    { section: 'الاستقبال' },
    { key: 'dashboard', label: 'لوحة اليوم', icon: 'dashboard' },
    { key: 'schedule', label: 'المواعيد', icon: 'calendar' },
    { key: 'queue', label: 'طابور الانتظار', icon: 'queue', badge: queue && queue.length ? queue.length : null },
    { key: 'patients', label: 'المرضى', icon: 'users' },
    { section: 'الحسابات' },
    { key: 'billing', label: 'الفواتير', icon: 'invoice' },
    { key: 'reminders', label: 'التذكيرات', icon: 'bell' },
    { key: 'reports', label: 'التقارير', icon: 'chart' },
  ];
  const [title, sub] = TITLES[nav] || TITLES.dashboard;

  const screens = {
    dashboard: <Dashboard user={user} go={go} />,
    schedule: <Schedule user={user} params={params} />,
    patients: <Patients user={user} params={params} />,
    queue: <Queue user={user} go={go} />,
    billing: <Billing user={user} params={params} />,
    reminders: <Reminders user={user} />,
    reports: <Reports user={user} />,
  };

  return (
    <Shell brand="reception" module={t('الاستقبال')} nav={navItems} active={nav} onNav={go}
      user={user} onLogout={logout} title={t(title)} subtitle={t(sub)}>
      {screens[nav] || screens.dashboard}
    </Shell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <Reception />
      </ToastProvider>
    </I18nProvider>
  );
}
