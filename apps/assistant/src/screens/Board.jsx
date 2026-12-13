import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Btn, StatusBadge, Empty, Avatar, Badge, Icon, useApi, useToast, Stat } from '@core/ui/components.jsx';
import { time } from '@core/ui/helpers.js';

export default function Board({ user, go }) {
  const { t } = useI18n();
  const toast = useToast();
  const { data: queue, reload } = useApi('appointments.queue', {}, [], { poll: 4000 });

  const list = queue || [];
  const waiting = list.filter((q) => q.status === 'waiting' || q.status === 'arrived');
  const inside = list.filter((q) => q.status === 'in_chair');

  const callIn = async (q) => {
    try {
      await window.noor.call('appointments.status', { id: q.id, status: 'in_chair', staffId: user.id, app: 'assistant' });
      toast.ok(`${q.patient_name} — ${t('على الكرسي')}`);
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const done = async (q) => {
    try {
      await window.noor.call('appointments.status', { id: q.id, status: 'done', staffId: user.id, app: 'assistant' });
      toast.ok(t('تم إنهاء الموعد'));
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const Card1 = ({ q, tint }) => (
    <div className="card" style={{ padding: 13, marginBottom: 10, background: 'rgba(255,255,255,.02)' }}>
      <div className="row">
        <Avatar name={q.patient_name} color={tint} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{q.patient_name}</div>
          <div className="tiny muted">{q.patient_code} · {q.doctor_ar}</div>
        </div>
        <div className="spacer" />
        <StatusBadge status={q.status} />
      </div>
      <div className="row wrap" style={{ gap: 6, marginTop: 9 }}>
        <span className="badge grey"><Icon name="chair" size={12} />{q.chair_ar}</span>
        <span className="badge sky"><Icon name="clock" size={12} />{time(q.start_at)}</span>
        <span className={`badge ${q.prep_done >= (q.prep_total || 5) ? 'green' : 'amber'}`}>
          <Icon name="check" size={12} />{t('تجهيز')} {q.prep_done}/{q.prep_total || 5}
        </span>
        {q.notes_unseen ? <span className="badge rose">{q.notes_unseen} {t('ملاحظة جديدة')}</span> : null}
      </div>
      <div className="row" style={{ marginTop: 10, gap: 6 }}>
        <Btn size="sm" variant="ghost" icon="check" onClick={() => go('prep', q)} data-testid={`prep-${q.id}`}>{t('تجهيز')}</Btn>
        <Btn size="sm" variant="ghost" icon="notes" onClick={() => go('notes', q)}>{t('ملاحظة')}</Btn>
        <div className="spacer" />
        {q.status === 'in_chair'
          ? <Btn size="sm" icon="check" onClick={() => done(q)}>{t('انتهى')}</Btn>
          : <Btn size="sm" variant="primary" icon="chair" onClick={() => callIn(q)} data-testid={`callin-${q.id}`}>{t('للكرسي')}</Btn>}
      </div>
    </div>
  );

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Stat label={t('مستني')} value={waiting.length} icon="queue" tint="var(--amber)" />
        <Stat label={t('على الكرسي')} value={inside.length} icon="chair" tint="var(--teal)" />
        <Stat label={t('إجمالي النهاردة')} value={list.length} icon="calendar" tint="var(--sky)" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title={`${t('مستني')} (${waiting.length})`} icon="queue" right={<span className="badge grey"><Icon name="sync" size={12} />{t('تلقائي')}</span>} />
          <div className="card-body" data-testid="board-waiting">
            {waiting.length ? waiting.map((q) => <Card1 key={q.id} q={q} tint="var(--amber)" />) : <Empty text={t('مفيش حد مستني')} icon="queue" />}
          </div>
        </Card>
        <Card>
          <CardHead title={`${t('على الكرسي')} (${inside.length})`} icon="chair" right={<Badge variant="teal">{t('الطبيب شغال')}</Badge>} />
          <div className="card-body" data-testid="board-inside">
            {inside.length ? inside.map((q) => <Card1 key={q.id} q={q} tint="var(--teal)" />) : <Empty text={t('الكراسي فاضية')} icon="chair" />}
          </div>
        </Card>
      </div>
    </div>
  );
}
