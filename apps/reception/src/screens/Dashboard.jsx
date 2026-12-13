import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Stat, StatusBadge, Btn, Empty, Icon, useApi, useToast, Avatar } from '@core/ui/components.jsx';
import { money, time, todayISO, shortDate } from '@core/ui/helpers.js';

export default function Dashboard({ user, go }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const day = todayISO();
  const { data: stats } = useApi('stats.overview', {}, [], { poll: 5000 });
  const { data: appts, reload } = useApi('appointments.range', { from: `${day} 00:00`, to: `${day} 23:59` }, [], { poll: 5000 });
  const { data: queue } = useApi('appointments.queue', {}, [], { poll: 5000 });
  const { data: activity } = useApi('activity.recent', { limit: 7 }, [], { poll: 8000 });

  const checkIn = async (a) => {
    try {
      await window.noor.call('appointments.status', { id: a.id, status: 'waiting', staffId: user.id, app: 'reception' });
      toast.ok(`${a.patient_name} — ${t('وصل')}`);
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const s = stats || { appointments: {}, week: [], doctors: [] };
  const weekMax = Math.max(1, ...(s.week || []).map((w) => w.s));

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <Stat label={t('مواعيد اليوم')} value={s.appointments.total || 0} icon="calendar" tint="var(--teal)"
          foot={<span>{t('انتهى')} {s.appointments.done || 0} · {t('منتظر')} {(s.appointments.waiting || 0) + (s.appointments.arrived || 0)}</span>}
          testId="stat-appointments" />
        <Stat label={t('طابور الانتظار')} value={queue ? queue.length : 0} icon="queue" tint="var(--amber)"
          foot={<span>{t('على الكرسي')} {s.appointments.in_chair || 0}</span>} testId="stat-queue" />
        <Stat label={t('تحصيل اليوم')} value={money(s.revenueToday || 0, '')} icon="card" tint="var(--green)"
          foot={<span className="mono">{t('ج.م')} · {t('الشهر')} {money(s.revenueMonth || 0, '')}</span>} testId="stat-revenue" />
        <Stat label={t('مستحق على المرضى')} value={money(s.outstanding || 0, '')} icon="invoice" tint="var(--rose)"
          foot={<span className="mono">{t('ج.م')} · {s.patientsTotal || 0} {t('مريض')}</span>} testId="stat-outstanding" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.65fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title={t('جدول اليوم')} icon="calendar" sub={shortDate(day, lang)}
            right={<Btn size="sm" variant="ghost" icon="arrow" onClick={() => go('schedule')}>{t('المواعيد')}</Btn>} />
          <div className="card-body" style={{ maxHeight: 430, overflowY: 'auto' }} data-testid="today-list">
            {appts && appts.length ? appts.map((a) => (
              <div key={a.id} className={`appt-row ${a.status === 'in_chair' ? 'active' : ''}`}>
                <div className="slot" style={{ color: 'var(--teal)' }}>{time(a.start_at)}</div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{a.patient_name}</div>
                  <div className="small muted">
                    {a.doctor_ar} · {a.chair_ar} {a.reason ? `· ${a.reason}` : ''}
                  </div>
                </div>
                <div className="hstack">
                  <StatusBadge status={a.status} />
                  {(a.status === 'booked') ? <Btn size="sm" icon="check" onClick={() => checkIn(a)}>{t('وصل')}</Btn> : null}
                </div>
              </div>
            )) : <Empty text={t('لا توجد مواعيد النهاردة')} icon="calendar" />}
          </div>
        </Card>

        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('طابور الانتظار')} icon="queue"
              right={<Btn size="sm" variant="ghost" icon="arrow" onClick={() => go('queue')}>{t('فتح')}</Btn>} />
            <div className="card-body">
              {queue && queue.length ? queue.slice(0, 4).map((q) => (
                <div key={q.id} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--line-soft)' }}>
                  <Avatar name={q.patient_name} size={30} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{q.patient_name}</div>
                    <div className="tiny muted">{q.doctor_ar} · {q.chair_ar}</div>
                  </div>
                  <div className="spacer" />
                  <StatusBadge status={q.status} />
                </div>
              )) : <div className="small muted">{t('مفيش حد مستني')}</div>}
            </div>
          </Card>

          <Card>
            <CardHead title={t('تحصيل آخر ٧ أيام')} icon="chart" />
            <div className="card-body">
              <div className="row" style={{ alignItems: 'flex-end', gap: 8, height: 92 }}>
                {(s.week || []).map((w) => (
                  <div key={w.d} style={{ flex: 1, textAlign: 'center' }} title={money(w.s)}>
                    <div style={{
                      height: Math.max(6, (w.s / weekMax) * 74), borderRadius: 6,
                      background: 'linear-gradient(180deg, #2dd4bf, #0f766e)', opacity: 0.85,
                    }} />
                    <div className="tiny muted" style={{ marginTop: 5 }}>{w.d.slice(8)}</div>
                  </div>
                ))}
                {!(s.week || []).length ? <div className="small muted">{t('لا توجد بيانات')}</div> : null}
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={t('آخر الحركة')} icon="sync" />
            <div className="card-body" style={{ maxHeight: 210, overflowY: 'auto' }}>
              {(activity || []).map((a) => (
                <div key={a.id} className="tl-item">
                  <div className="tl-ico"><Icon name={a.action.startsWith('invoice') ? 'card' : a.action.startsWith('note') ? 'notes' : 'check'} size={14} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className="small">{a.detail || a.action}</div>
                    <div className="tiny muted">{a.staff_ar || ''} · {time(a.at)}</div>
                  </div>
                </div>
              ))}
              {!(activity || []).length ? <div className="small muted">{t('لا توجد بيانات')}</div> : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
