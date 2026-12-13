import React, { useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Field, Input, Select, Textarea, Badge, Empty, Icon, useApi, useToast,
} from '@core/ui/components.jsx';
import { time, shortDate } from '@core/ui/helpers.js';

export default function Notes({ user, sel }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data: queue } = useApi('appointments.queue', {}, [], { poll: 6000 });
  const { data: patients } = useApi('patients.list', { limit: 100 }, []);
  const { data: rows, reload } = useApi('notes.list', {}, [], { poll: 5000 });
  const [patientId, setPatientId] = useState(sel ? sel.patient_id : '');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState('normal');

  const send = async () => {
    if (!patientId) { toast.err(t('اختار المريض')); return; }
    if (!body.trim()) { toast.err(t('اكتب الملاحظة')); return; }
    const appt = (queue || []).find((q) => q.patient_id === Number(patientId));
    try {
      await window.noor.call('notes.add', {
        patientId: Number(patientId), appointmentId: appt ? appt.id : null, body, priority, staffId: user.id, app: 'assistant',
      });
      toast.ok(t('الملاحظة وصلت للطبيب'));
      setBody('');
      reload();
    } catch (e) { toast.err(e.message); }
  };

  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1.4fr', alignItems: 'start', gap: 14 }}>
      <Card>
        <CardHead title={t('ملاحظة جديدة')} icon="notes" sub={t('بتظهر على شاشة الطبيب على طول')} />
        <div className="card-body grid" style={{ gap: 10 }}>
          <Field label={t('المريض')}>
            <Select value={patientId} onChange={(e) => setPatientId(e.target.value)} data-testid="note-patient">
              <option value="">—</option>
              {(queue || []).map((q) => <option key={`q-${q.id}`} value={q.patient_id}>{q.patient_name} (في الطابور)</option>)}
              {(patients || []).filter((p) => !(queue || []).find((q) => q.patient_id === p.id))
                .map((p) => <option key={`p-${p.id}`} value={p.id}>{p.name} · {p.code}</option>)}
            </Select>
          </Field>
          <Field label={t('الملاحظة')}>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: 96 }}
              placeholder={t('مثال: المريض جايب أشعة جديدة ومحتاج يتراجع عليها')} data-testid="note-body" />
          </Field>
          <div className="row">
            <Btn size="sm" variant={priority === 'urgent' ? 'danger' : 'ghost'} onClick={() => setPriority(priority === 'urgent' ? 'normal' : 'urgent')}>
              <Icon name="alert" size={13} />{t('عاجل')}
            </Btn>
            <div className="spacer" />
            <Btn variant="primary" icon="send" onClick={send} data-testid="send-note-btn">{t('إرسال')}</Btn>
          </div>
        </div>
      </Card>

      <Card>
        <CardHead title={t('الملاحظات المرسلة')} icon="notes" right={<Badge variant="grey">{(rows || []).length}</Badge>} />
        <div className="card-body" style={{ maxHeight: 'calc(100vh - 240px)', overflowY: 'auto' }} data-testid="notes-list">
          {(rows || []).length ? (rows || []).map((n) => (
            <div key={n.id} className="appt-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <Badge variant={n.priority === 'urgent' ? 'rose' : 'grey'} dot>{n.priority === 'urgent' ? t('عاجل') : t('عادي')}</Badge>
                  <span className="small" style={{ fontWeight: 600 }}>{n.patient_name}</span>
                  <span className="tiny muted">{n.author_ar} · {shortDate(n.created_at, lang)} {time(n.created_at)}</span>
                </div>
                <div style={{ marginTop: 6 }}>{n.body}</div>
              </div>
              {n.seen_at ? <Badge variant="green">{t('الطبيب شافها')}</Badge> : <Badge variant="amber">{t('جديد')}</Badge>}
            </div>
          )) : <Empty text={t('لا توجد ملاحظات')} icon="notes" />}
        </div>
      </Card>
    </div>
  );
}
