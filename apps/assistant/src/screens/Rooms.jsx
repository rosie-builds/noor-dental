import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Badge, Empty, Avatar, StatusBadge, Icon, useApi } from '@core/ui/components.jsx';
import { time, todayISO } from '@core/ui/helpers.js';

export default function Rooms({ user }) {
  const { t } = useI18n();
  const day = todayISO();
  const { data: chairs } = useApi('chairs.list', {});
  const { data: appts } = useApi('appointments.range', { from: `${day} 00:00`, to: `${day} 23:59` }, [], { poll: 6000 });

  const list = appts || [];
  const byChair = (id) => list.filter((a) => a.chair_id === id && a.status !== 'cancelled');

  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', alignItems: 'start', gap: 14 }}>
      {(chairs || []).map((c) => {
        const items = byChair(c.id);
        const current = items.find((a) => a.status === 'in_chair');
        const next = items.find((a) => a.status === 'waiting' || a.status === 'booked');
        return (
          <Card key={c.id}>
            <CardHead title={c.name_ar} icon={c.kind === 'imaging' ? 'image' : 'chair'}
              sub={c.kind === 'imaging' ? t('غرفة الأشعة') : t('كرسي')}
              right={current ? <Badge variant="teal">{t('مشغول')}</Badge> : <Badge variant="green">{t('فاضي')}</Badge>} />
            <div className="card-body">
              <div className="small muted" style={{ marginBottom: 8 }}>{t('دلوقتي')}</div>
              {current ? (
                <div className="row" style={{ marginBottom: 12 }}>
                  <Avatar name={current.patient_name} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{current.patient_name}</div>
                    <div className="tiny muted">{current.doctor_ar} · {current.reason || ''}</div>
                  </div>
                </div>
              ) : <div className="small" style={{ marginBottom: 12, color: 'var(--muted)' }}>—</div>}

              <div className="small muted" style={{ marginBottom: 6 }}>{t('بعد كده')}</div>
              {next ? (
                <div className="row">
                  <span className="slot" style={{ color: 'var(--teal)' }}>{time(next.start_at)}</span>
                  <div>
                    <div style={{ fontSize: 12.5 }}>{next.patient_name}</div>
                    <div className="tiny muted">{next.doctor_ar}</div>
                  </div>
                  <div className="spacer" />
                  <StatusBadge status={next.status} />
                </div>
              ) : <div className="small muted">—</div>}

              <div className="divider" />
              <div className="row">
                <Icon name="calendar" size={14} />
                <span className="small muted">{items.length} {t('موعد النهاردة')}</span>
                <div className="spacer" />
                <span className="small muted">{items.filter((a) => a.status === 'done').length} {t('خلص')}</span>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
