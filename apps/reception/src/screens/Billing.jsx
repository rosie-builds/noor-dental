import React, { useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Modal, Field, Input, Select, Seg, StatusBadge, Empty, Avatar, useApi, useToast, Stat, Icon, Badge,
} from '@core/ui/components.jsx';
import PrintPreview from '@core/ui/PrintPreview.jsx';
import { money, shortDate, todayISO, csv } from '@core/ui/helpers.js';

const METHODS = [['cash', 'كاش'], ['card', 'فيزا / ماستر'], ['wallet', 'محفظة إلكترونية'], ['insurance', 'تأمين']];

function InvoiceModal({ id, user, onClose, onChanged }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data: inv, reload } = useApi('billing.get', { id }, [id]);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [preview, setPreview] = useState(null);
  if (!inv) return null;
  const remaining = Math.max(0, inv.total - inv.paid);

  const pay = async () => {
    try {
      await window.noor.call('billing.pay', {
        invoiceId: id, amount: Number(amount || remaining), method, staffId: user.id, app: 'reception',
      });
      toast.ok(t('تم تسجيل الدفع'));
      setAmount('');
      reload();
      onChanged && onChanged();
    } catch (e) { toast.err(e.message); }
  };

  const print = async () => {
    const meta = await window.noor.call('meta.get');
    const p = await window.noor.call('patients.get', { id: inv.patient_id });
    setPreview({ template: 'receipt', payload: { clinic: meta, invoice: inv, patient: p.patient } });
  };

  return (
    <>
      <Modal title={`${t('فاتورة')} ${inv.number}`} icon="invoice" onClose={onClose} size="wide"
        footer={<>
          <Btn variant="ghost" icon="pdf" onClick={print} data-testid="print-receipt">{t('إيصال PDF')}</Btn>
          <div className="spacer" />
          <Btn variant="ghost" onClick={onClose}>{t('إغلاق')}</Btn>
        </>}>
        <div className="row wrap" style={{ marginBottom: 12 }}>
          <Avatar name={inv.patient_name} />
          <div>
            <div style={{ fontWeight: 700 }}>{inv.patient_name}</div>
            <div className="small muted">{inv.patient_code} · {inv.patient_phone} · {shortDate(inv.created_at, lang)}</div>
          </div>
          <div className="spacer" />
          <StatusBadge status={inv.status} />
        </div>

        <table className="data" style={{ marginBottom: 14 }}>
          <thead><tr><th>{t('البند')}</th><th>{t('الكمية')}</th><th>{t('السعر')}</th><th>{t('الإجمالي')}</th></tr></thead>
          <tbody>
            {inv.items.map((it) => (
              <tr key={it.id}><td>{it.description}</td><td className="mono">{it.qty}</td>
                <td className="mono">{money(it.price)}</td><td className="mono">{money(it.price * it.qty)}</td></tr>
            ))}
          </tbody>
        </table>

        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <div className="kv">
              <div className="k">{t('الإجمالي')}</div><div className="mono">{money(inv.subtotal)}</div>
              <div className="k">{t('الخصم')}</div><div className="mono">{money(inv.discount)}</div>
              <div className="k">{t('التأمين')}</div><div className="mono">{money(inv.insurance_covered)}</div>
              <div className="k">{t('المطلوب')}</div><div className="mono" style={{ fontWeight: 700 }}>{money(inv.total)}</div>
              <div className="k">{t('المدفوع')}</div><div className="mono" style={{ color: 'var(--green)' }}>{money(inv.paid)}</div>
              <div className="k">{t('المتبقي')}</div><div className="mono" style={{ color: remaining ? 'var(--amber)' : 'var(--muted)' }}>{money(remaining)}</div>
            </div>
            {inv.payments.length ? (
              <div style={{ marginTop: 12 }}>
                <div className="tiny muted" style={{ marginBottom: 6 }}>{t('سجل الدفع')}</div>
                {inv.payments.map((p) => (
                  <div key={p.id} className="row small" style={{ padding: '5px 0', borderBottom: '1px dashed var(--line-soft)' }}>
                    <Icon name="card" size={13} />
                    <span>{t((METHODS.find((m) => m[0] === p.method) || [])[1] || p.method)}</span>
                    <div className="spacer" />
                    <span className="mono">{money(p.amount)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {remaining > 0 ? (
            <div className="card" style={{ padding: 14, background: 'rgba(45,212,191,.04)' }}>
              <div className="card-title" style={{ marginBottom: 10 }}>{t('تحصيل دفعة')}</div>
              <div className="grid" style={{ gap: 10 }}>
                <Field label={t('المبلغ')}><Input type="number" value={amount} placeholder={String(remaining)}
                  onChange={(e) => setAmount(e.target.value)} data-testid="pay-amount" /></Field>
                <Field label={t('طريقة الدفع')}>
                  <Select value={method} onChange={(e) => setMethod(e.target.value)} data-testid="pay-method">
                    {METHODS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
                  </Select>
                </Field>
                <Btn variant="primary" icon="check" onClick={pay} data-testid="pay-submit">{t('تسجيل الدفع')}</Btn>
              </div>
            </div>
          ) : <div className="alert-box info">{t('الفاتورة مدفوعة بالكامل')}</div>}
        </div>
      </Modal>
      {preview ? <PrintPreview {...preview} title={t('إيصال')} onClose={() => setPreview(null)} /> : null}
    </>
  );
}

export default function Billing({ user }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const { data: rows, reload } = useApi('billing.list', { status, q }, [status, q]);
  const { data: stats } = useApi('stats.overview', {}, [], { poll: 10000 });

  const list = rows || [];
  const totalDue = list.reduce((s, i) => s + (i.total - i.paid), 0);

  const exportCsv = async () => {
    const header = ['number', 'patient', 'created_at', 'subtotal', 'discount', 'insurance', 'total', 'paid', 'status'];
    const body = list.map((i) => [i.number, i.patient_name, i.created_at, i.subtotal, i.discount, i.insurance_covered, i.total, i.paid, i.status]);
    const res = await window.noor.csv(`invoices-${todayISO()}.csv`, csv([header, ...body]));
    if (res.ok) toast.ok(`${t('تم التصدير')}: ${res.path.split('/').pop()}`); else toast.err(res.error);
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <Stat label={t('إجمالي المستحق')} value={money(totalDue, '')} icon="invoice" tint="var(--rose)" />
        <Stat label={t('تحصيل اليوم')} value={money(stats ? stats.revenueToday : 0, '')} icon="card" tint="var(--green)" />
        <Stat label={t('فواتير غير مدفوعة')} value={list.filter((i) => i.status === 'unpaid').length} icon="alert" tint="var(--amber)" />
        <Stat label={t('عدد الفواتير')} value={list.length} icon="notes" tint="var(--sky)" />
      </div>

      <div className="row wrap">
        <Seg value={status} onChange={setStatus} options={[
          { value: 'all', label: t('كل') }, { value: 'unpaid', label: t('غير مدفوع') },
          { value: 'partial', label: t('مدفوع جزئيًا') }, { value: 'paid', label: t('مدفوع') },
        ]} />
        <Input placeholder={t('بحث بالاسم أو رقم الفاتورة')} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 260 }} />
        <div className="spacer" />
        <Btn variant="ghost" icon="csv" onClick={exportCsv}>{t('تصدير CSV')}</Btn>
        <Btn variant="ghost" icon="sync" onClick={reload}>{t('تحديث')}</Btn>
      </div>

      <Card>
        <CardHead title={t('الفواتير')} icon="invoice" right={<span className="badge grey">{list.length}</span>} />
        <div className="tbl-scroll" style={{ maxHeight: 'calc(100vh - 320px)' }}>
          <table className="data">
            <thead><tr><th>{t('الفاتورة')}</th><th>{t('المريض')}</th><th>{t('التاريخ')}</th><th>{t('الإجمالي')}</th><th>{t('المدفوع')}</th><th>{t('المتبقي')}</th><th>{t('الحالة')}</th></tr></thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.id} onClick={() => setOpenId(i.id)} style={{ cursor: 'pointer' }}>
                  <td className="mono small">{i.number}</td>
                  <td>{i.patient_name}</td>
                  <td className="small muted">{shortDate(i.created_at, lang)}</td>
                  <td className="mono">{money(i.total)}</td>
                  <td className="mono" style={{ color: 'var(--green)' }}>{money(i.paid)}</td>
                  <td className="mono" style={{ color: i.total - i.paid > 0 ? 'var(--amber)' : 'var(--muted)' }}>{money(i.total - i.paid)}</td>
                  <td><StatusBadge status={i.status} /></td>
                </tr>
              ))}
              {!list.length ? <tr><td colSpan="7"><Empty text={t('لا توجد فواتير')} icon="invoice" /></td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>

      {openId ? <InvoiceModal id={openId} user={user} onClose={() => setOpenId(null)} onChanged={reload} /> : null}
    </div>
  );
}
