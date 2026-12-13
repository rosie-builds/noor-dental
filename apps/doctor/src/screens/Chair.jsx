import React, { useEffect, useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Field, Input, Textarea, StatusBadge, Empty, Avatar, useApi, useToast, Badge, Icon, Modal,
} from '@core/ui/components.jsx';
import PrintPreview from '@core/ui/PrintPreview.jsx';
import Gallery from './Gallery.jsx';
import { money, shortDate, time, age } from '@core/ui/helpers.js';

const TABS = [
  ['case', 'الحالة'], ['xray', 'الأشعة والصور'], ['notes', 'ملاحظات المساعدة'], ['plan', 'خطة العلاج'], ['rx', 'الروشتة'],
];

export default function Chair({ user, sel, setSel, go }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [tab, setTab] = useState('case');
  const [form, setForm] = useState({ chief_complaint: '', examination: '', diagnosis: '', notes: '' });
  const [preview, setPreview] = useState(null);

  const day = new Date().toISOString().slice(0, 10);
  const { data: today } = useApi('appointments.range', { from: `${day} 00:00`, to: `${day} 23:59`, doctorId: user.id }, [], { poll: 8000 });
  const { data: queue } = useApi('appointments.queue', {}, [], { poll: 6000 });
  const { data: file, reload: reloadFile } = useApi('patients.get', { id: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const { data: notes, reload: reloadNotes } = useApi('notes.list', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId], { poll: 5000 });
  const { data: plan } = useApi('plan.list', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId], { poll: 8000 });
  const { data: rx } = useApi('rx.list', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const { data: chart } = useApi('chart.get', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const { data: meta } = useApi('meta.get');

  const visit = file && sel && sel.visitId ? file.visits.find((v) => v.id === sel.visitId) : (file && file.visits.find((v) => v.status === 'open'));

  useEffect(() => {
    if (visit) {
      setForm({
        chief_complaint: visit.chief_complaint || '',
        examination: visit.examination || '',
        diagnosis: visit.diagnosis || '',
        notes: visit.notes || '',
      });
    }
  }, [visit && visit.id]);

  if (!sel) {
    const rows = [...(queue || []), ...((today || []).filter((a) => !(queue || []).find((q) => q.id === a.id)))];
    return (
      <Card>
        <CardHead title={t('اختار المريض')} icon="users" sub={t('من الطابور أو من جدول اليوم')} />
        <div className="card-body">
          {rows.length ? rows.map((a) => (
            <div key={a.id} className="appt-row" style={{ gridTemplateColumns: '70px 1fr auto' }}>
              <div className="slot" style={{ color: 'var(--teal)' }}>{time(a.start_at)}</div>
              <div className="row" style={{ gap: 9 }}>
                <Avatar name={a.patient_name} size={30} />
                <div>
                  <div style={{ fontWeight: 600 }}>{a.patient_name}</div>
                  <div className="tiny muted">{a.patient_code} · {a.chair_ar} · {a.reason || ''}</div>
                </div>
              </div>
              <div className="hstack">
                <StatusBadge status={a.status} />
                <Btn size="sm" icon="chair" onClick={async () => {
                  try {
                    const v = await window.noor.call('visits.open', { patientId: a.patient_id, doctorId: user.id, appointmentId: a.id, staffId: user.id });
                    setSel({ patientId: a.patient_id, patientName: a.patient_name, patientCode: a.patient_code, visitId: v.id });
                  } catch (e) { toast.err(e.message); }
                }}>{t('ابدأ')}</Btn>
              </div>
            </div>
          )) : <Empty text={t('مفيش مرضى')} icon="users" />}
        </div>
      </Card>
    );
  }

  const patient = file ? file.patient : null;
  const unseen = (notes || []).filter((n) => !n.seen_at);

  const save = async () => {
    if (!visit) { toast.err(t('ابدأ زيارة الأول')); return; }
    try {
      await window.noor.call('visits.update', { id: visit.id, ...form, staffId: user.id });
      toast.ok(t('تم حفظ الحالة'));
      reloadFile();
    } catch (e) { toast.err(e.message); }
  };

  const closeVisit = async () => {
    if (!visit) return;
    try {
      await window.noor.call('visits.close', { id: visit.id, staffId: user.id });
      toast.ok(t('تم إنهاء الزيارة'));
      reloadFile();
    } catch (e) { toast.err(e.message); }
  };

  const markSeen = async () => {
    if (!unseen.length) return;
    await window.noor.call('notes.seen', { ids: unseen.map((n) => n.id), staffId: user.id });
    reloadNotes();
    toast.ok(t('تم تعليم الملاحظات كمقروءة'));
  };

  const printReport = () => {
    setPreview({
      template: 'visitReport',
      payload: {
        clinic: meta, patient, doctor: user, visit: visit || { started_at: new Date().toISOString().slice(0, 16).replace('T', ' ') },
        chart, plan, rx,
      },
    });
  };

  const planTotal = (plan || []).filter((p) => p.status !== 'cancelled').reduce((s, p) => s + p.price * p.qty, 0);

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: '1.9fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title={patient ? patient.name : ''} icon="user"
            sub={patient ? `${patient.code} · ${patient.phone} · ${age(patient.birth_year) || '—'} ${t('سنة')} · ${patient.blood_type || ''}` : ''}
            right={<>
              {visit ? <Badge variant="amber">{t('زيارة')} #{visit.id} · {time(visit.started_at)}</Badge> : <Badge variant="grey">{t('بدون زيارة')}</Badge>}
            </>} />
          <div className="card-body">
            {patient && patient.allergies ? (
              <div className="alert-box danger small" style={{ marginBottom: 12 }}>
                <strong>{t('حساسية')}:</strong> {patient.allergies} {patient.chronic ? `· ${t('أمراض مزمنة')}: ${patient.chronic}` : ''}
              </div>
            ) : null}
            <div className="row wrap" style={{ gap: 8 }}>
              {!visit ? (
                <Btn variant="primary" icon="check" onClick={async () => {
                  const v = await window.noor.call('visits.open', { patientId: sel.patientId, doctorId: user.id, staffId: user.id });
                  setSel({ ...sel, visitId: v.id });
                }}>{t('بدء زيارة')}</Btn>
              ) : (
                <Btn icon="check" onClick={closeVisit} data-testid="close-visit">{t('إنهاء الزيارة')}</Btn>
              )}
              <Btn variant="ghost" icon="pdf" onClick={printReport} data-testid="print-report">{t('تقرير حالة PDF')}</Btn>
              <Btn variant="ghost" icon="tooth" onClick={() => go('odontogram')}>{t('خريطة الأسنان')}</Btn>
              <Btn variant="ghost" icon="notes" onClick={() => go('plan')}>{t('خطة العلاج')}</Btn>
              <Btn variant="ghost" icon="pill" onClick={() => go('rx')}>{t('الروشتة')}</Btn>
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title={t('ملخص سريع')} icon="sparkle" />
          <div className="card-body">
            <div className="kv">
              <div className="k">{t('عدد الزيارات')}</div><div>{patient ? patient.visits_count : '—'}</div>
              <div className="k">{t('آخر زيارة')}</div><div>{patient && patient.last_visit ? shortDate(patient.last_visit, lang) : '—'}</div>
              <div className="k">{t('المستحق')}</div><div className="mono" style={{ color: patient && patient.balance > 0 ? 'var(--amber)' : 'var(--muted)' }}>{money(patient ? patient.balance : 0)}</div>
              <div className="k">{t('خطة العلاج')}</div><div className="mono">{money(planTotal)}</div>
              <div className="k">{t('أسنان مسجلة')}</div><div>{(chart || []).length}</div>
              <div className="k">{t('ملاحظات جديدة')}</div><div style={{ color: unseen.length ? 'var(--rose)' : 'var(--muted)' }}>{unseen.length}</div>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="card-head">
          <div className="seg">
            {TABS.map(([k, l]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-testid={`tab-${k}`}>
                {t(l)}{k === 'notes' && unseen.length ? ` (${unseen.length})` : ''}
              </button>
            ))}
          </div>
        </div>
        <div className="card-body">
          {tab === 'case' ? (
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label={t('الشكوى الرئيسية')}><Textarea value={form.chief_complaint} onChange={(e) => setForm({ ...form, chief_complaint: e.target.value })} data-testid="case-complaint" /></Field>
              <Field label={t('الفحص الإكليني')}><Textarea value={form.examination} onChange={(e) => setForm({ ...form, examination: e.target.value })} data-testid="case-exam" /></Field>
              <Field label={t('التشخيص')}><Textarea value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} data-testid="case-diagnosis" /></Field>
              <Field label={t('ملاحظات وخطة الجلسة')}><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} data-testid="case-notes" /></Field>
              <div style={{ gridColumn: '1 / -1' }} className="row">
                <Btn variant="primary" icon="check" onClick={save} data-testid="save-case">{t('حفظ الحالة')}</Btn>
                <span className="tiny muted">{t('الحفظ يظهر فورًا في ملف المريض عند الاستقبال')}</span>
              </div>
            </div>
          ) : null}

          {tab === 'xray' ? <Gallery user={user} sel={sel} compact /> : null}

          {tab === 'notes' ? (
            <div>
              <div className="row" style={{ marginBottom: 10 }}>
                <div className="small muted">{t('ملاحظات المساعدة اللي بتوصل من الشاشة اللي جانبك')}</div>
                <div className="spacer" />
                <Btn size="sm" variant="ghost" icon="check" onClick={markSeen} disabled={!unseen.length}>{t('تعليم كمقروء')}</Btn>
              </div>
              {(notes || []).length ? notes.map((n) => (
                <div key={n.id} className="appt-row" style={{ gridTemplateColumns: '1fr auto' }}>
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <Badge variant={n.priority === 'urgent' ? 'rose' : 'grey'} dot>{n.priority === 'urgent' ? t('عاجل') : t('عادي')}</Badge>
                      <span className="small" style={{ fontWeight: 600 }}>{n.author_ar}</span>
                      <span className="tiny muted">{time(n.created_at)}</span>
                      {!n.seen_at ? <Badge variant="amber">{t('جديد')}</Badge> : null}
                    </div>
                    <div style={{ marginTop: 6 }}>{n.body}</div>
                  </div>
                </div>
              )) : <Empty text={t('لا توجد ملاحظات')} icon="notes" />}
            </div>
          ) : null}

          {tab === 'plan' ? (
            <div>
              <table className="data">
                <thead><tr><th>{t('السن')}</th><th>{t('الإجراء')}</th><th>{t('الحالة')}</th><th>{t('السعر')}</th></tr></thead>
                <tbody>
                  {(plan || []).map((p) => (
                    <tr key={p.id}>
                      <td className="mono">{p.tooth || '—'}</td>
                      <td>{p.description}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td className="mono">{money(p.price * p.qty)}</td>
                    </tr>
                  ))}
                  {!(plan || []).length ? <tr><td colSpan="4"><Empty text={t('لا توجد خطة')} icon="notes" /></td></tr> : null}
                </tbody>
              </table>
              <div className="row" style={{ marginTop: 10 }}>
                <div className="spacer" />
                <div style={{ fontWeight: 700 }}>{t('الإجمالي')}: <span className="mono">{money(planTotal)}</span></div>
              </div>
            </div>
          ) : null}

          {tab === 'rx' ? (
            <div>
              {(rx || []).map((r) => (
                <div key={r.id} className="appt-row" style={{ gridTemplateColumns: '1fr auto' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.drug}</div>
                    <div className="tiny muted">{[r.dose, r.freq, r.duration].filter(Boolean).join(' — ')}</div>
                  </div>
                  <span className="tiny muted">{shortDate(r.created_at, lang)}</span>
                </div>
              ))}
              {!(rx || []).length ? <Empty text={t('لا توجد أدوية')} icon="pill" /> : null}
            </div>
          ) : null}
        </div>
      </Card>

      {preview ? <PrintPreview {...preview} title={t('تقرير حالة')} onClose={() => setPreview(null)} /> : null}
    </div>
  );
}
