import React from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Btn, Badge, Empty, Avatar, useApi, useToast, Icon } from '@core/ui/components.jsx';
import { time, shortDate } from '@core/ui/helpers.js';

export default function Notes({ user, sel }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data: rows, reload } = useApi('notes.list', {}, [], { poll: 5000 });
  const list = rows || [];
  const unseen = list.filter((n) => !n.seen_at);

  const seen = async (ids) => {
    if (!ids.length) return;
    await window.noor.call('notes.seen', { ids, staffId: user.id });
    reload();
    toast.ok(t('تم تعليم الملاحظات كمقروءة'));
  };

  const groups = list.reduce((acc, n) => {
    const key = n.patient_name || '—';
    (acc[key] = acc[key] || []).push(n);
    return acc;
  }, {});

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="row wrap">
        <div className="small muted">{t('ملاحظات المساعدة بتوصل لحظيًا من الشاشة اللي جانبك')}</div>
        <div className="spacer" />
        {unseen.length ? <Badge variant="rose">{unseen.length} {t('جديد')}</Badge> : null}
        <Btn size="sm" icon="check" onClick={() => seen(unseen.map((n) => n.id))} disabled={!unseen.length} data-testid="mark-seen">
          {t('تعليم الكل كمقروء')}
        </Btn>
      </div>

      {Object.keys(groups).length ? Object.entries(groups).map(([patient, items]) => (
        <Card key={patient}>
          <CardHead title={patient} icon="user" right={<Badge variant="grey">{items.length}</Badge>} />
          <div className="card-body">
            {items.map((n) => (
              <div key={n.id} className="appt-row" style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <div className="row" style={{ gap: 8 }}>
                    <Badge variant={n.priority === 'urgent' ? 'rose' : 'grey'} dot>{n.priority === 'urgent' ? t('عاجل') : t('عادي')}</Badge>
                    <span className="small" style={{ fontWeight: 600 }}>{n.author_ar}</span>
                    <span className="tiny muted">{shortDate(n.created_at, lang)} · {time(n.created_at)}</span>
                    {!n.seen_at ? <Badge variant="amber">{t('جديد')}</Badge> : <Badge variant="green">{t('مقروء')}</Badge>}
                  </div>
                  <div style={{ marginTop: 7 }}>{n.body}</div>
                </div>
                {!n.seen_at ? <Btn size="sm" variant="ghost" icon="check" onClick={() => seen([n.id])}>{t('مقروء')}</Btn> : null}
              </div>
            ))}
          </div>
        </Card>
      )) : <Card><div className="card-body"><Empty text={t('لا توجد ملاحظات')} icon="notes" /></div></Card>}
    </div>
  );
}
