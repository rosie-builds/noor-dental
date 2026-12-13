import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, StatusBadge, Btn, Empty, Avatar, useApi, useToast, Icon } from '@core/ui/components.jsx';
import { money, time, age } from '@core/ui/helpers.js';

export default function Queue({ user, go }) {
  const { t } = useI18n();
  const toast = useToast();
  const { data: queue, reload } = useApi('appointments.queue', {}, [], { poll: 4000 });

  const setStatus = async (a, status) => {
    try {
      await window.noor.call('appointments.status', { id: a.id, status, staffId: user.id, app: 'reception' });
      toast.ok(`${a.patient_name} — ${t(status === 'in_chair' ? 'على الكرسي' : status === 'done' ? 'انتهى' : 'منتظر')}`);
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const waiting = (queue || []).filter((q) => q.status === 'waiting' || q.status === 'arrived');
  const inside = (queue || []).filter((q) => q.status === 'in_chair');

  const Column = ({ title, icon, tint, items, actions }) => (
    <Card>
      <CardHead title={`${title} (${items.length})`} icon={icon}
        right={<span className="badge grey">{t('يتحدث تلقائيًا')}</span>} />
      <div className="card-body" style={{ minHeight: 220 }} data-testid={`queue-${icon}`}>
        {items.length ? items.map((q) => (
          <div key={q.id} className="card" style={{ padding: 13, marginBottom: 10, background: 'rgba(255,255,255,0.02)' }}>
            <div className="row">
              <Avatar name={q.patient_name} color={tint} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{q.patient_name}</div>
                <div className="tiny muted">{q.patient_code} · {q.patient_phone} · {q.doctor_ar}</div>
              </div>
              <div className="spacer" />
              <StatusBadge status={q.status} />
            </div>
            <div className="row wrap" style={{ marginTop: 10, gap: 8 }}>
              <span className="badge grey"><Icon name="chair" size={12} />{q.chair_ar}</span>
              <span className="badge sky"><Icon name="clock" size={12} />{time(q.start_at)}</span>
              <span className="badge teal">{t('تجهيز')} {q.prep_done}/{q.prep_total || 5}</span>
              {q.notes_count ? <span className="badge amber"><Icon name="notes" size={12} />{q.notes_count}</span> : null}
              <div className="spacer" />
              {actions(q)}
            </div>
          </div>
        )) : <Empty text={t('مفيش حد في الطابور')} icon={icon} />}
      </div>
    </Card>
  );

  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
      <Column title={t('مستني')} icon="queue" tint="var(--amber)" items={waiting}
        actions={(q) => (
          <>
            <Btn size="sm" variant="ghost" icon="users" onClick={() => go('patients', { openId: q.patient_id })}>{t('الملف')}</Btn>
            <Btn size="sm" icon="chair" onClick={() => setStatus(q, 'in_chair')} data-testid={`call-${q.id}`}>{t('استدعاء للكرسي')}</Btn>
          </>
        )} />
      <Column title={t('على الكرسي')} icon="chair" tint="var(--teal)" items={inside}
        actions={(q) => (
          <>
            <Btn size="sm" variant="ghost" icon="invoice" onClick={() => go('billing', { patientId: q.patient_id })}>{t('الفواتير')}</Btn>
            <Btn size="sm" variant="primary" icon="check" onClick={() => setStatus(q, 'done')} data-testid={`done-${q.id}`}>{t('انتهى')}</Btn>
          </>
        )} />
    </div>
  );
}
