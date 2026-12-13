import React, { useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Btn, Stat, Input, Empty, Icon, Avatar, useApi, useToast, Badge, StatusBadge } from '@core/ui/components.jsx';
import PrintPreview from '@core/ui/PrintPreview.jsx';
import { money, shortDate, time, todayISO, dayName, csv } from '@core/ui/helpers.js';

const waNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return digits;
};

export function Reminders() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data: rows } = useApi('appointments.upcoming', { days: 3 }, [], { poll: 30000 });
  const { data: meta } = useApi('meta.get');
  const clinic = (meta && meta.clinic_name) || 'عيادة نور دنتال';

  const message = (a) => `أهلاً ${a.patient_name}، بنفكرك بموعدك في ${clinic} يوم ${shortDate(a.start_at, 'ar')} الساعة ${time(a.start_at)} مع ${a.doctor_ar}. لو محتاج تغيّر الموعد كلمنا على ${(meta && meta.clinic_phone) || ''}.`;

  const send = (a) => {
    const url = `https://wa.me/${waNumber(a.patient_phone)}?text=${encodeURIComponent(message(a))}`;
    window.noor.openExternal(url);
    toast.ok(`${t('فتح واتساب')} — ${a.patient_name}`);
  };

  const copy = async (a) => {
    try { await navigator.clipboard.writeText(message(a)); toast.ok(t('تم النسخ')); } catch (e) { toast.err(e.message); }
  };

  const groups = (rows || []).reduce((acc, a) => {
    const d = a.start_at.slice(0, 10);
    (acc[d] = acc[d] || []).push(a);
    return acc;
  }, {});

  return (
    <div className="grid" style={{ gap: 14 }}>
      <Card>
        <CardHead title={t('تذكيرات المواعيد الجاية')} icon="bell"
          sub={t('٣ أيام قدام — ابعت تذكير واتساب بضغطة')}
          right={<span className="badge teal">{(rows || []).length} {t('موعد')}</span>} />
        <div className="card-body">
          {Object.keys(groups).length ? Object.entries(groups).map(([d, items]) => (
            <div key={d} style={{ marginBottom: 18 }}>
              <div className="row" style={{ marginBottom: 8 }}>
                <div style={{ fontWeight: 700 }}>{dayName(d, lang)}</div>
                <div className="small muted">{shortDate(d, lang)}</div>
                <div className="spacer" />
                <Badge variant="grey">{items.length}</Badge>
              </div>
              {items.map((a) => (
                <div key={a.id} className="appt-row" style={{ gridTemplateColumns: '70px 1fr auto' }}>
                  <div className="slot" style={{ color: 'var(--teal)' }}>{time(a.start_at)}</div>
                  <div className="row" style={{ gap: 9 }}>
                    <Avatar name={a.patient_name} size={28} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{a.patient_name}</div>
                      <div className="tiny muted">{a.patient_phone} · {a.doctor_ar} · {a.reason || ''}</div>
                    </div>
                  </div>
                  <div className="hstack">
                    <Btn size="sm" variant="ghost" icon="notes" onClick={() => copy(a)}>{t('نسخ')}</Btn>
                    <Btn size="sm" icon="send" onClick={() => send(a)} data-testid={`remind-${a.id}`}>{t('واتساب')}</Btn>
                  </div>
                </div>
              ))}
            </div>
          )) : <Empty text={t('لا توجد مواعيد قادمة')} icon="bell" />}
        </div>
      </Card>
    </div>
  );
}

export function Reports() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const { data: report } = useApi('reports.day', { date }, [date]);
  const { data: meta } = useApi('meta.get');
  const [preview, setPreview] = useState(null);

  const r = report || { appointments: [], revenue: [], items: [], totals: {} };

  const exportCsv = async () => {
    const header = ['time', 'patient', 'doctor', 'reason', 'status'];
    const body = r.appointments.map((a) => [time(a.start_at), a.patient_name, a.doctor_ar, a.reason, a.status]);
    const res = await window.noor.csv(`day-report-${date}.csv`, csv([header, ...body]));
    if (res.ok) toast.ok(`${t('تم التصدير')}: ${res.path.split('/').pop()}`); else toast.err(res.error);
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="row wrap">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 160 }} data-testid="report-date" />
        <div className="spacer" />
        <Btn variant="ghost" icon="csv" onClick={exportCsv}>{t('تصدير CSV')}</Btn>
        <Btn icon="pdf" onClick={() => setPreview({ template: 'dayReport', payload: { clinic: meta, report: r } })} data-testid="report-pdf">
          {t('تقرير PDF')}
        </Btn>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <Stat label={t('مواعيد')} value={r.totals.appointments || 0} icon="calendar" tint="var(--teal)" />
        <Stat label={t('تم')} value={r.totals.done || 0} icon="check" tint="var(--green)" />
        <Stat label={t('إلغاء / عدم حضور')} value={r.totals.cancelled || 0} icon="x" tint="var(--rose)" />
        <Stat label={t('إيراد اليوم')} value={money(r.totals.revenue || 0, '')} icon="card" tint="var(--amber)" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.5fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title={`${t('جدول')} ${shortDate(date, lang)}`} icon="calendar" />
          <div className="tbl-scroll" style={{ maxHeight: 420 }}>
            <table className="data">
              <thead><tr><th>{t('الوقت')}</th><th>{t('المريض')}</th><th>{t('الطبيب')}</th><th>{t('السبب')}</th><th>{t('الحالة')}</th></tr></thead>
              <tbody>
                {r.appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{time(a.start_at)}</td>
                    <td>{a.patient_name}</td>
                    <td className="small">{a.doctor_ar}</td>
                    <td className="small muted">{a.reason || '—'}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
                {!r.appointments.length ? <tr><td colSpan="5"><Empty text={t('لا توجد بيانات')} icon="chart" /></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid" style={{ gap: 14 }}>
          <Card>
            <CardHead title={t('التحصيل حسب الطريقة')} icon="card" />
            <div className="card-body">
              {r.revenue.length ? r.revenue.map((x) => (
                <div key={x.method} className="row" style={{ padding: '7px 0', borderBottom: '1px dashed var(--line-soft)' }}>
                  <Icon name="card" size={14} />
                  <span className="small">{x.method}</span>
                  <div className="spacer" />
                  <span className="mono">{money(x.total)}</span>
                </div>
              )) : <div className="small muted">{t('لا يوجد تحصيل')}</div>}
            </div>
          </Card>
          <Card>
            <CardHead title={t('أكثر الإجراءات')} icon="chart" />
            <div className="card-body">
              {r.items.length ? r.items.map((x) => (
                <div key={x.description} className="row" style={{ padding: '7px 0', borderBottom: '1px dashed var(--line-soft)' }}>
                  <span className="small">{x.description}</span>
                  <div className="spacer" />
                  <span className="badge grey">{x.qty}</span>
                  <span className="mono small">{money(x.total)}</span>
                </div>
              )) : <div className="small muted">{t('لا توجد بيانات')}</div>}
            </div>
          </Card>
        </div>
      </div>

      {preview ? <PrintPreview {...preview} title={t('تقرير اليوم')} onClose={() => setPreview(null)} /> : null}
    </div>
  );
}
