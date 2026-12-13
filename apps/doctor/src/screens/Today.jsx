import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Btn, StatusBadge, Empty, Avatar, useApi, useToast, Stat } from '@core/ui/components.jsx';
import { money, time, todayISO, shortDate } from '@core/ui/helpers.js';

export default function Today({ user, sel, setSel, go }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const day = todayISO();
  const { data: appts, reload } = useApi('appointments.range', { from: `${day} 00:00`, to: `${day} 23:59`, doctorId: user.id }, [], { poll: 6000 });
  const { data: queue } = useApi('appointments.queue', {}, [], { poll: 6000 });

  const list = appts || [];
  const done = list.filter((a) => a.status === 'done').length;
  const mine = (queue || []).filter((q) => q.doctor_id === user.id);

  const start = async (a) => {
    try {
      const visit = await window.noor.call('visits.open', {
        patientId: a.patient_id, doctorId: user.id, appointmentId: a.id, staffId: user.id,
      });
      setSel({ patientId: a.patient_id, patientName: a.patient_name, patientCode: a.patient_code, visitId: visit.id });
      toast.ok(`${t('الزيارة بدأت')} — ${a.patient_name}`);
      reload();
      go('chair');
    } catch (e) { toast.err(e.message); }
  };

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <Stat label={t('مواعيدي النهاردة')} value={list.length} icon="calendar" tint="var(--teal)" />
        <Stat label={t('خلصت')} value={done} icon="check" tint="var(--green)" />
        <Stat label={t('في الطابور')} value={mine.length} icon="queue" tint="var(--amber)" />
        <Stat label={t('متبقي')} value={Math.max(0, list.length - done)} icon="clock" tint="var(--sky)" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.6fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title={t('جدولي')} icon="calendar" sub={shortDate(day, lang)}
            right={<Btn size="sm" variant="ghost" icon="sync" onClick={reload}>{t('تحديث')}</Btn>} />
          <div className="card-body" style={{ maxHeight: 'calc(100vh - 300px)', overflowY: 'auto' }} data-testid="doctor-today">
            {list.length ? list.map((a) => (
              <div key={a.id} className={`appt-row ${a.status === 'in_chair' ? 'active' : ''}`}>
                <div className="slot" style={{ color: 'var(--teal)' }}>{time(a.start_at)}</div>
                <div className="row" style={{ gap: 9, minWidth: 0 }}>
                  <Avatar name={a.patient_name} size={30} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{a.patient_name}</div>
                    <div className="tiny muted">{a.chair_ar} · {a.reason || ''}</div>
                  </div>
                </div>
                <div className="hstack">
                  <StatusBadge status={a.status} />
                  {a.status !== 'done' && a.status !== 'cancelled' ? (
                    <Btn size="sm" icon="chair" onClick={() => start(a)} data-testid={`start-${a.id}`}>{t('ابدأ')}</Btn>
                  ) : (
                    <Btn size="sm" variant="ghost" icon="eye" onClick={() => {
                      setSel({ patientId: a.patient_id, patientName: a.patient_name, patientCode: a.patient_code, visitId: null });
                      go('chair');
                    }}>{t('فتح')}</Btn>
                  )}
                </div>
              </div>
            )) : <Empty text={t('مفيش مواعيد النهاردة')} icon="calendar" />}
          </div>
        </Card>

        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('في الطابور')} icon="queue" right={<span className="badge grey">{mine.length}</span>} />
            <div className="card-body">
              {mine.length ? mine.map((q) => (
                <div key={q.id} className="row" style={{ padding: '9px 0', borderBottom: '1px solid var(--line-soft)' }}>
                  <Avatar name={q.patient_name} size={30} />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{q.patient_name}</div>
                    <div className="tiny muted">{q.chair_ar} · {t('تجهيز')} {q.prep_done}/{q.prep_total || 5}</div>
                  </div>
                  <div className="spacer" />
                  <Btn size="sm" icon="chair" onClick={() => start(q)}>{t('استدعاء')}</Btn>
                </div>
              )) : <div className="small muted">{t('مفيش حد مستني')}</div>}
            </div>
          </Card>

          <Card>
            <CardHead title={t('اختصارات')} icon="sparkle" />
            <div className="card-body grid" style={{ gap: 8 }}>
              <Btn variant="ghost" icon="tooth" onClick={() => go('odontogram')}>{t('خريطة الأسنان')}</Btn>
              <Btn variant="ghost" icon="notes" onClick={() => go('plan')}>{t('خطة العلاج')}</Btn>
              <Btn variant="ghost" icon="pill" onClick={() => go('rx')}>{t('الروشتة')}</Btn>
              <Btn variant="ghost" icon="image" onClick={() => go('gallery')}>{t('الأشعة والصور')}</Btn>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
