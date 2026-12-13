import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Stat, Badge, Empty, Avatar, StatusBadge, useApi, Btn, useToast } from '@core/ui/components.jsx';
import { money, time, todayISO, csv } from '@core/ui/helpers.js';

export default function Shift({ user }) {
  const { t } = useI18n();
  const toast = useToast();
  const day = todayISO();
  const { data: stats } = useApi('stats.overview', {}, [], { poll: 10000 });
  const { data: appts } = useApi('appointments.range', { from: `${day} 00:00`, to: `${day} 23:59` }, [], { poll: 8000 });
  const { data: notes } = useApi('notes.list', {}, [], { poll: 8000 });

  const list = appts || [];
  const done = list.filter((a) => a.status === 'done');
  const myNotes = (notes || []).filter((n) => n.author_id === user.id);

  const exportCsv = async () => {
    const header = ['time', 'patient', 'doctor', 'status'];
    const body = list.map((a) => [time(a.start_at), a.patient_name, a.doctor_ar, a.status]);
    const res = await window.noor.csv(`shift-${day}.csv`, csv([header, ...body]));
    if (res.ok) toast.ok(`${t('تم التصدير')}: ${res.path.split('/').pop()}`); else toast.err(res.error);
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <Stat label={t('مرضى النهاردة')} value={list.length} icon="users" tint="var(--teal)" />
        <Stat label={t('خلصوا')} value={done.length} icon="check" tint="var(--green)" />
        <Stat label={t('ملاحظات بعتها')} value={myNotes.length} icon="notes" tint="var(--violet)" />
        <Stat label={t('تحصيل اليوم')} value={money(stats ? stats.revenueToday : 0, '')} icon="card" tint="var(--amber)" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.4fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title={t('مرضى اليوم')} icon="users" right={<Btn size="sm" variant="ghost" icon="csv" onClick={exportCsv}>{t('تصدير CSV')}</Btn>} />
          <div className="tbl-scroll" style={{ maxHeight: 'calc(100vh - 300px)' }}>
            <table className="data">
              <thead><tr><th>{t('الوقت')}</th><th>{t('المريض')}</th><th>{t('الطبيب')}</th><th>{t('الحالة')}</th></tr></thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{time(a.start_at)}</td>
                    <td>{a.patient_name}</td>
                    <td className="small">{a.doctor_ar}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
                {!list.length ? <tr><td colSpan="4"><Empty text={t('لا توجد بيانات')} icon="chart" /></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHead title={t('آخر ملاحظاتي')} icon="notes" right={<Badge variant="grey">{myNotes.length}</Badge>} />
          <div className="card-body">
            {myNotes.length ? myNotes.slice(0, 8).map((n) => (
              <div key={n.id} className="row" style={{ padding: '7px 0', borderBottom: '1px dashed var(--line-soft)' }}>
                <Avatar name={n.patient_name || '?'} size={26} />
                <div style={{ minWidth: 0 }}>
                  <div className="tiny muted">{n.patient_name} · {time(n.created_at)}</div>
                  <div className="small">{n.body}</div>
                </div>
              </div>
            )) : <div className="small muted">{t('لا توجد ملاحظات')}</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
