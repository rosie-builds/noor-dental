import React, { useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Btn, Field, Input, Textarea, Empty, Badge, useApi, useToast, Icon, Avatar } from '@core/ui/components.jsx';
import PrintPreview from '@core/ui/PrintPreview.jsx';
import { shortDate } from '@core/ui/helpers.js';

const COMMON = [
  'أوجمنتين ١ جم', 'بروفين ٤٠٠ مجم', 'فلاجيل ٥٠٠ مجم', 'كتافلام ٥٠ مجم', 'بانادول إكسترا',
  'غسول كلورهيكسيدين ٠.١٢٪', 'أموكسيل ٥٠٠ مجم', 'زيثروماكس ٥٠٠ مجم', 'فيتامين د ٥٠٠٠',
];
const FREQS = ['مرة يوميًا', 'كل ١٢ ساعة', 'كل ٨ ساعات', 'كل ٦ ساعات', 'عند اللزوم'];
const DURATIONS = ['٣ أيام', '٥ أيام', '٧ أيام', '١٠ أيام', '١٤ يوم'];

export default function Prescription({ user, sel }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data: rx, reload } = useApi('rx.list', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const { data: meta } = useApi('meta.get');
  const { data: file } = useApi('patients.get', { id: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const [form, setForm] = useState({ drug: '', dose: 'قرص', freq: 'كل ١٢ ساعة', duration: '٥ أيام', instructions: '' });
  const [preview, setPreview] = useState(null);

  if (!sel) return null;
  const items = rx || [];

  const add = async () => {
    if (!form.drug.trim()) { toast.err(t('اسم الدواء مطلوب')); return; }
    try {
      await window.noor.call('rx.add', {
        patientId: sel.patientId, visitId: sel.visitId || null, doctorId: user.id, ...form, staffId: user.id,
      });
      toast.ok(t('تمت إضافة الدواء'));
      setForm({ drug: '', dose: 'قرص', freq: 'كل ١٢ ساعة', duration: '٥ أيام', instructions: '' });
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const remove = async (id) => {
    await window.noor.call('rx.remove', { id, patientId: sel.patientId, staffId: user.id });
    reload();
  };

  const print = () => {
    const visit = file && file.visits.find((v) => v.id === sel.visitId) || (file && file.visits[0]);
    setPreview({
      template: 'prescription',
      payload: { clinic: meta, patient: file ? file.patient : { name: '', code: '' }, doctor: user, visit, items },
    });
  };

  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1.5fr', alignItems: 'start', gap: 14 }}>
      <Card>
        <CardHead title={t('دواء جديد')} icon="pill" sub={file ? file.patient.name : ''} />
        <div className="card-body grid" style={{ gap: 10 }}>
          <Field label={t('الدواء')}>
            <Input list="common-drugs" value={form.drug} onChange={(e) => setForm({ ...form, drug: e.target.value })} data-testid="rx-drug" />
            <datalist id="common-drugs">{COMMON.map((d) => <option key={d} value={d} />)}</datalist>
          </Field>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label={t('الجرعة')}><Input value={form.dose} onChange={(e) => setForm({ ...form, dose: e.target.value })} /></Field>
            <Field label={t('التكرار')}>
              <Input list="freqs" value={form.freq} onChange={(e) => setForm({ ...form, freq: e.target.value })} />
              <datalist id="freqs">{FREQS.map((f) => <option key={f} value={f} />)}</datalist>
            </Field>
          </div>
          <Field label={t('المدة')}>
            <Input list="durs" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
            <datalist id="durs">{DURATIONS.map((d) => <option key={d} value={d} />)}</datalist>
          </Field>
          <Field label={t('تعليمات')}><Textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder={t('بعد الأكل — مع بروبيوتيك')} /></Field>
          <Btn variant="primary" icon="plus" onClick={add} data-testid="add-rx">{t('أضف للروشتة')}</Btn>
          {file && file.patient.allergies ? (
            <div className="alert-box danger small">{t('حساسية')}: {file.patient.allergies}</div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHead title={t('الروشتة')} icon="notes" right={<>
          <Badge variant="teal">{items.length}</Badge>
          <Btn size="sm" icon="pdf" onClick={print} disabled={!items.length} data-testid="rx-pdf">{t('طباعة PDF')}</Btn>
        </>} />
        <div className="card-body">
          {items.length ? items.map((r) => (
            <div key={r.id} className="appt-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <Icon name="pill" size={14} />
                  <span style={{ fontWeight: 600 }}>{r.drug}</span>
                </div>
                <div className="tiny muted" style={{ marginTop: 3 }}>
                  {[r.dose, r.freq, r.duration].filter(Boolean).join(' — ')}
                  {r.instructions ? ` · ${r.instructions}` : ''}
                </div>
              </div>
              <div className="hstack">
                <span className="tiny muted">{shortDate(r.created_at, lang)}</span>
                <Btn size="sm" variant="ghost" icon="trash" onClick={() => remove(r.id)} />
              </div>
            </div>
          )) : <Empty text={t('مفيش أدوية في الروشتة')} icon="pill" />}
        </div>
      </Card>

      {preview ? <PrintPreview {...preview} title={t('روشتة')} onClose={() => setPreview(null)} /> : null}
    </div>
  );
}
