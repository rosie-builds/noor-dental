import React, { useMemo, useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Field, Input, Select, StatusBadge, Badge, Empty, useApi, useToast, Icon, Avatar,
} from '@core/ui/components.jsx';
import PrintPreview from '@core/ui/PrintPreview.jsx';
import { money } from '@core/ui/helpers.js';

const CATS = {
  exam: 'فحص', imaging: 'أشعة', preventive: 'وقائي', restorative: 'حشو', endodontics: 'عصب',
  prosthetics: 'تركيبات', surgery: 'جراحة', cosmetic: 'تجميل', ortho: 'تقويم', pediatric: 'أطفال', periodontics: 'لثة',
};

export default function Plan({ user, sel }) {
  const { t } = useI18n();
  const toast = useToast();
  const { data: procs } = useApi('procedures.list', {});
  const { data: plan, reload } = useApi('plan.list', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId], { poll: 8000 });
  const { data: chart } = useApi('chart.get', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const { data: meta } = useApi('meta.get');
  const { data: file } = useApi('patients.get', { id: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const [form, setForm] = useState({ procedureId: '', tooth: '', qty: 1, price: '' });
  const [preview, setPreview] = useState(null);

  const items = plan || [];
  const total = items.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + i.price * i.qty, 0);
  const proc = (procs || []).find((p) => String(p.id) === String(form.procedureId));

  if (!sel) return null;

  const add = async () => {
    if (!form.procedureId) { toast.err(t('اختار الإجراء')); return; }
    try {
      await window.noor.call('plan.add', {
        patientId: sel.patientId, visitId: sel.visitId || null, procedureId: Number(form.procedureId),
        tooth: form.tooth ? Number(form.tooth) : null, price: form.price === '' ? undefined : Number(form.price),
        qty: Number(form.qty) || 1, staffId: user.id,
      });
      toast.ok(t('تمت إضافة الإجراء'));
      setForm({ procedureId: '', tooth: '', qty: 1, price: '' });
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const setStatus = async (id, status) => {
    await window.noor.call('plan.status', { id, status, staffId: user.id });
    reload();
  };

  const remove = async (id) => {
    await window.noor.call('plan.remove', { id, staffId: user.id });
    reload();
  };

  const invoice = async () => {
    const billable = items.filter((i) => i.status !== 'cancelled');
    if (!billable.length) { toast.err(t('مفيش بنود في الخطة')); return; }
    try {
      const inv = await window.noor.call('billing.create', {
        patientId: sel.patientId, visitId: sel.visitId || null,
        items: billable.map((i) => ({ description: `${i.description}${i.tooth ? ` — ${t('سن')} ${i.tooth}` : ''}`, qty: i.qty, price: i.price })),
        staffId: user.id, app: 'chairside', note: 'فاتورة من خطة العلاج',
      });
      toast.ok(`${t('تم إنشاء فاتورة')} ${inv.number} — ${money(inv.total)}`);
    } catch (e) { toast.err(e.message); }
  };

  const print = () => setPreview({
    template: 'treatmentPlan',
    payload: { clinic: meta, patient: file ? file.patient : { name: '', code: '' }, doctor: user, items, chart },
  });

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1.7fr', alignItems: 'start', gap: 14 }}>
        <Card>
          <CardHead title={t('إضافة إجراء')} icon="plus" sub={t('من قائمة أسعار العيادة')} />
          <div className="card-body grid" style={{ gap: 10 }}>
            <Field label={t('الإجراء')}>
              <Select value={form.procedureId} onChange={(e) => setForm({ ...form, procedureId: e.target.value, price: '' })} data-testid="proc-select">
                <option value="">—</option>
                {(procs || []).map((p) => (
                  <option key={p.id} value={p.id}>{p.name_ar} · {p.price}</option>
                ))}
              </Select>
            </Field>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label={t('السن (اختياري)')}><Input type="number" value={form.tooth} onChange={(e) => setForm({ ...form, tooth: e.target.value })} data-testid="proc-tooth" /></Field>
              <Field label={t('الكمية')}><Input type="number" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></Field>
            </div>
            <Field label={t('السعر (ج.م)')} hint={proc ? `${t('السعر الأساسي')}: ${proc.price}` : ''}>
              <Input type="number" value={form.price} placeholder={proc ? String(proc.price) : ''} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Btn variant="primary" icon="plus" onClick={add} data-testid="add-plan">{t('أضف للخطة')}</Btn>
            <div className="divider" />
            <div className="row">
              <span className="small muted">{t('إجمالي الخطة')}</span>
              <div className="spacer" />
              <span style={{ fontWeight: 700 }} className="mono">{money(total)}</span>
            </div>
            <Btn icon="invoice" onClick={invoice} data-testid="plan-invoice">{t('إنشاء فاتورة من الخطة')}</Btn>
            <Btn variant="ghost" icon="pdf" onClick={print}>{t('طباعة الخطة PDF')}</Btn>
          </div>
        </Card>

        <Card>
          <CardHead title={t('خطة العلاج')} icon="notes" sub={file ? file.patient.name : ''}
            right={<Badge variant="teal">{items.length} {t('بند')}</Badge>} />
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data" data-testid="plan-table">
              <thead><tr><th>{t('السن')}</th><th>{t('الإجراء')}</th><th>{t('الحالة')}</th><th>{t('السعر')}</th><th /></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="mono">{i.tooth || '—'}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{i.description}</div>
                      <div className="tiny muted">{i.proc_code || ''} · {t('الكمية')} {i.qty}</div>
                    </td>
                    <td><StatusBadge status={i.status} /></td>
                    <td className="mono">{money(i.price * i.qty)}</td>
                    <td>
                      <div className="hstack" style={{ justifyContent: 'flex-end' }}>
                        {i.status === 'planned' ? <Btn size="sm" variant="ghost" onClick={() => setStatus(i.id, 'in_progress')}>{t('بدء')}</Btn> : null}
                        {i.status === 'in_progress' ? <Btn size="sm" variant="ghost" onClick={() => setStatus(i.id, 'done')}>{t('تم')}</Btn> : null}
                        <Btn size="sm" variant="ghost" icon="trash" onClick={() => remove(i.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
                {!items.length ? <tr><td colSpan="5"><Empty text={t('مفيش بنود في الخطة')} icon="notes" /></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {preview ? <PrintPreview {...preview} title={t('خطة علاج')} onClose={() => setPreview(null)} /> : null}
    </div>
  );
}
