import React, { useEffect, useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Field, Textarea, Badge, Empty, Avatar, Icon, StatusBadge, useApi, useToast,
} from '@core/ui/components.jsx';
import { time } from '@core/ui/helpers.js';

export default function Prep({ user, sel, setSel }) {
  const { t } = useI18n();
  const toast = useToast();
  const { data: queue, reload: reloadQueue } = useApi('appointments.queue', {}, [], { poll: 5000 });
  const [note, setNote] = useState('');
  const [priority, setPriority] = useState('normal');

  const current = (queue || []).find((q) => sel && q.id === sel.id) || null;
  const { data: checks, reload: reloadChecks } = useApi('prep.get', { appointmentId: current ? current.id : null }, [current && current.id], { poll: 5000 });
  const { data: notes, reload: reloadNotes } = useApi('notes.list', { appointmentId: current ? current.id : null }, [current && current.id], { poll: 5000 });

  const toggle = async (itemKey) => {
    try {
      await window.noor.call('prep.toggle', { appointmentId: current.id, itemKey, staffId: user.id });
      reloadChecks();
      reloadQueue();
    } catch (e) { toast.err(e.message); }
  };

  const sendNote = async () => {
    if (!note.trim()) { toast.err(t('اكتب الملاحظة الأول')); return; }
    try {
      await window.noor.call('notes.add', {
        patientId: current.patient_id, appointmentId: current.id, body: note, priority, staffId: user.id, app: 'assistant',
      });
      toast.ok(t('الملاحظة وصلت للطبيب'));
      setNote('');
      reloadNotes();
    } catch (e) { toast.err(e.message); }
  };

  const doneCount = (checks || []).filter((c) => c.done).length;

  return (
    <div className="grid" style={{ gridTemplateColumns: '0.9fr 1.4fr', alignItems: 'start', gap: 14 }}>
      <Card>
        <CardHead title={t('اختار مريض')} icon="queue" right={<Badge variant="grey">{(queue || []).length}</Badge>} />
        <div className="card-body" style={{ maxHeight: 'calc(100vh - 240px)', overflowY: 'auto' }} data-testid="prep-list">
          {(queue || []).length ? (queue || []).map((q) => (
            <button key={q.id} onClick={() => setSel(q)} className="row" style={{
              width: '100%', textAlign: 'start', padding: '9px 10px', borderRadius: 10, border: '1px solid',
              borderColor: sel && sel.id === q.id ? 'rgba(45,212,191,.45)' : 'var(--line-soft)',
              background: sel && sel.id === q.id ? 'rgba(45,212,191,.08)' : 'transparent', color: 'inherit',
              cursor: 'pointer', marginBottom: 7,
            }}>
              <Avatar name={q.patient_name} size={30} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>{q.patient_name}</div>
                <div className="tiny muted">{q.chair_ar} · {time(q.start_at)} · {t('تجهيز')} {q.prep_done}/{q.prep_total || 5}</div>
              </div>
              <div className="spacer" />
              <StatusBadge status={q.status} />
            </button>
          )) : <Empty text={t('مفيش حد في الطابور')} icon="queue" />}
        </div>
      </Card>

      {current ? (
        <div className="grid" style={{ gap: 14 }}>
          <Card>
            <CardHead title={current.patient_name} icon="user"
              sub={`${current.patient_code} · ${current.doctor_ar} · ${current.chair_ar}`}
              right={<Badge variant={doneCount === (checks || []).length ? 'green' : 'amber'}>{doneCount}/{(checks || []).length || 5}</Badge>} />
            <div className="card-body">
              <div className="grid" style={{ gap: 8 }} data-testid="prep-checks">
                {(checks || []).map((c) => (
                  <button key={c.key} onClick={() => toggle(c.key)} data-testid={`check-${c.key}`}
                    className="row" style={{
                      width: '100%', textAlign: 'start', padding: '11px 12px', borderRadius: 11, cursor: 'pointer',
                      border: `1px solid ${c.done ? 'rgba(52,211,153,.4)' : 'var(--line)'}`,
                      background: c.done ? 'rgba(52,211,153,.08)' : 'rgba(255,255,255,.015)', color: 'inherit',
                    }}>
                    <span style={{
                      width: 20, height: 20, borderRadius: 6, display: 'grid', placeItems: 'center',
                      border: `1.5px solid ${c.done ? 'var(--green)' : '#33475f'}`, color: 'var(--green)',
                    }}>{c.done ? <Icon name="check" size={13} /> : null}</span>
                    <span style={{ fontSize: 13, fontWeight: c.done ? 600 : 400 }}>{t(c.ar)}</span>
                    <div className="spacer" />
                    {c.at ? <span className="tiny muted">{time(c.at)}</span> : null}
                  </button>
                ))}
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <Btn variant="primary" icon="chair" onClick={async () => {
                  await window.noor.call('appointments.status', { id: current.id, status: 'in_chair', staffId: user.id, app: 'assistant' });
                  toast.ok(t('المريض دخل الكرسي'));
                  reloadQueue();
                }} data-testid="send-to-chair">{t('تم التجهيز — للكرسي')}</Btn>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={t('ملاحظة سريعة للطبيب')} icon="notes" right={<Badge variant="grey">{t('بتوصل فورًا')}</Badge>} />
            <div className="card-body grid" style={{ gap: 10 }}>
              <Field label={t('الملاحظة')}>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('مثال: ضغط الدم مرتفع النهاردة')} data-testid="prep-note" />
              </Field>
              <div className="row">
                <Btn size="sm" variant={priority === 'urgent' ? 'danger' : 'ghost'} onClick={() => setPriority(priority === 'urgent' ? 'normal' : 'urgent')}>
                  <Icon name="alert" size={13} />{t('عاجل')}
                </Btn>
                <div className="spacer" />
                <Btn icon="send" onClick={sendNote} data-testid="send-note">{t('إرسال للطبيب')}</Btn>
              </div>
              {(notes || []).length ? (
                <div>
                  <div className="divider" />
                  {(notes || []).slice(0, 4).map((n) => (
                    <div key={n.id} className="row small" style={{ padding: '5px 0' }}>
                      <Badge variant={n.priority === 'urgent' ? 'rose' : 'grey'}>{n.priority === 'urgent' ? t('عاجل') : t('عادي')}</Badge>
                      <span>{n.body}</span>
                      <div className="spacer" />
                      <span className="tiny muted">{time(n.created_at)}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      ) : (
        <Card><div className="card-body"><Empty text={t('اختار مريض من القائمة عشان تبدأ التجهيز')} icon="check" /></div></Card>
      )}
    </div>
  );
}
