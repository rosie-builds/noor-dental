import React, { useState } from 'react';
import { I18nProvider, useI18n } from '@core/ui/i18n.jsx';
import { ToastProvider, Shell, LoginScreen, useApi } from '@core/ui/components.jsx';
import Board from './screens/Board.jsx';
import Prep from './screens/Prep.jsx';
import Notes from './screens/Notes.jsx';
import Rooms from './screens/Rooms.jsx';
import Shift from './screens/Shift.jsx';

const TITLES = {
  board: ['طابور الانتظار', 'اللي مستني واللي على الكرسي — نفس الداتابيز اللي عند الاستقبال والطبيب'],
  prep: ['تجهيز المرضى', 'قائمة التجهيز قبل دخول الطبيب'],
  notes: ['ملاحظات للطبيب', 'بتوصل على شاشة الطبيب فورًا'],
  rooms: ['الغرف والكراسي', 'مين جوه ومين جاي'],
  shift: ['ملخص الشيفت', 'حصيلة اليوم وتقرير سريع'],
};

function Assistant() {
  const { t } = useI18n();
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('noor.assistant.user');
    return saved ? JSON.parse(saved) : null;
  });
  const [nav, setNav] = useState('board');
  const [sel, setSel] = useState(null);
  const { data: queue } = useApi('appointments.queue', {}, [], { poll: 4000 });

  const login = (u) => { localStorage.setItem('noor.assistant.user', JSON.stringify(u)); setUser(u); };
  const logout = () => { localStorage.removeItem('noor.assistant.user'); setUser(null); setSel(null); };

  if (!user) {
    return <LoginScreen appName="نور دنتال — المساعد" appSub="شاشة المساعد · Assistant" role="assistant" onLogin={login} />;
  }

  const go = (key, s) => { setNav(key); if (s !== undefined) setSel(s); };
  const navItems = [
    { section: 'الشغل' },
    { key: 'board', label: 'طابور الانتظار', icon: 'queue', badge: queue && queue.length ? queue.length : null },
    { key: 'prep', label: 'تجهيز المرضى', icon: 'check' },
    { key: 'notes', label: 'ملاحظات للطبيب', icon: 'notes' },
    { section: 'العيادة' },
    { key: 'rooms', label: 'الغرف والكراسي', icon: 'room' },
    { key: 'shift', label: 'ملخص الشيفت', icon: 'chart' },
  ];
  const [title, sub] = TITLES[nav] || TITLES.board;

  const screens = {
    board: <Board user={user} go={go} />,
    prep: <Prep user={user} sel={sel} setSel={setSel} />,
    notes: <Notes user={user} sel={sel} />,
    rooms: <Rooms user={user} />,
    shift: <Shift user={user} />,
  };

  return (
    <Shell brand="assistant" module={t('المساعد')} nav={navItems} active={nav} onNav={(k) => go(k)}
      user={user} onLogout={logout} title={t(title)} subtitle={t(sub)}>
      {screens[nav] || screens.board}
    </Shell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <Assistant />
      </ToastProvider>
    </I18nProvider>
  );
}
