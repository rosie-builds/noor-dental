import React, { useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Modal, Field, Input, Select, Textarea, StatusBadge, Empty, Avatar, useApi, useToast, Badge, Icon,
} from '@core/ui/components.jsx';
import { money, shortDate, age, csv, todayISO } from '@core/ui/helpers.js';

function MediaThumb({ id, title }) {
  const { data } = useApi('media.data', { id }, [id]);
  return (
    <div className="img-tile" style={{ height: 108 }} title={title}>
      {data ? <img src={data} alt={title} /> : <div className="center" style={{ height: '100%' }}><Icon name="image" /></div>}
      <div className="cap">{title}</div>
    </div>
  );
}

function NewPatientModal({ user, onClose, onSaved }) {
  const { t } = useI18n();
  const toast = useToast();
  const [form, setForm] = useState({
    name: '', phone: '', gender: 'male', birth_year: '', address: '', national_id: '', blood_type: '',
    allergies: '', chronic: '', notes: '', insurance_provider: '', insurance_policy: '', insurance_pct: 0,
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    try {
      const p = await window.noor.call('patients.create', { ...form, staffId: user.id, app: 'reception' });
      toast.ok(`${t('تم تسجيل المريض')} — ${p.code}`);
      onSaved(p);
    } catch (e) { toast.err(e.message); }
  };
  return (
    <Modal title={t('مريض جديد')} icon="users" onClose={onClose} size="wide"
      footer={<><Btn variant="primary" icon="check" onClick={save} data-testid="save-patient">{t('حفظ الملف')}</Btn>
        <Btn variant="ghost" onClick={onClose}>{t('إلغاء')}</Btn></>}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
        <Field label={t('الاسم بالكامل')}><Input value={form.name} onChange={(e) => set('name', e.target.value)} data-testid="patient-name" /></Field>
        <Field label={t('التليفون')}><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} data-testid="patient-phone" /></Field>
        <Field label={t('النوع')}>
          <Select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
            <option value="male">{t('ذكر')}</option><option value="female">{t('أنثى')}</option>
          </Select>
        </Field>
        <Field label={t('سنة الميلاد')}><Input type="number" value={form.birth_year} onChange={(e) => set('birth_year', e.target.value)} /></Field>
        <Field label={t('فصيلة الدم')}>
          <Select value={form.blood_type} onChange={(e) => set('blood_type', e.target.value)}>
            <option value="">—</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b}>{b}</option>)}
          </Select>
        </Field>
        <Field label={t('الرقم القومي')}><Input value={form.national_id} onChange={(e) => set('national_id', e.target.value)} /></Field>
        <Field label={t('العنوان')}><Input value={form.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label={t('حساسية')}><Input value={form.allergies} onChange={(e) => set('allergies', e.target.value)} /></Field>
        <Field label={t('أمراض مزمنة')}><Input value={form.chronic} onChange={(e) => set('chronic', e.target.value)} /></Field>
        <Field label={t('شركة التأمين')}><Input value={form.insurance_provider} onChange={(e) => set('insurance_provider', e.target.value)} /></Field>
        <Field label={t('رقم البوليصة')}><Input value={form.insurance_policy} onChange={(e) => set('insurance_policy', e.target.value)} /></Field>
        <Field label={t('نسبة التغطية %')}><Input type="number" value={form.insurance_pct} onChange={(e) => set('insurance_pct', e.target.value)} /></Field>
        <div style={{ gridColumn: '1 / -1' }}>
          <Field label={t('ملاحظات')}><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>
      </div>
    </Modal>
  );
}

function PatientFile({ id, onClose }) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState('file');
  const { data } = useApi('patients.get', { id }, [id]);
  if (!data) return null;
  const { patient, visits, appointments, invoices, media, rx } = data;
  return (
    <Modal title={`${patient.name} — ${patient.code}`} icon="user" onClose={onClose} size="wide">
      <div className="row wrap" style={{ marginBottom: 14 }}>
        <Avatar name={patient.name} size={44} />
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{patient.name}</div>
          <div className="small muted">{patient.phone} · {age(patient.birth_year) ? `${age(patient.birth_year)} ${t('سنة')}` : '—'} · {patient.address || ''}</div>
        </div>
        <div className="spacer" />
        {patient.balance > 0 ? <Badge variant="rose">{t('مستحق')} {money(patient.balance)}</Badge> : <Badge variant="green">{t('لا مستحقات')}</Badge>}
      </div>
      {patient.allergies ? <div className="alert-box danger small" style={{ marginBottom: 12 }}>{t('حساسية')}: {patient.allergies}</div> : null}

      <div className="seg" style={{ marginBottom: 14 }}>
        {[['file', 'الملف'], ['visits', 'الزيارات'], ['invoices', 'الفواتير'], ['media', 'الأشعة والصور']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(l)}</button>
        ))}
      </div>

      {tab === 'file' ? (
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div className="kv">
            <div className="k">{t('الكود')}</div><div className="mono">{patient.code}</div>
            <div className="k">{t('التليفون')}</div><div className="mono">{patient.phone}</div>
            <div className="k">{t('النوع')}</div><div>{patient.gender === 'female' ? t('أنثى') : t('ذكر')}</div>
            <div className="k">{t('سنة الميلاد')}</div><div>{patient.birth_year || '—'}</div>
            <div className="k">{t('فصيلة الدم')}</div><div>{patient.blood_type || '—'}</div>
            <div className="k">{t('الرقم القومي')}</div><div className="mono">{patient.national_id || '—'}</div>
          </div>
          <div className="kv">
            <div className="k">{t('أمراض مزمنة')}</div><div>{patient.chronic || '—'}</div>
            <div className="k">{t('التأمين')}</div><div>{patient.insurance_provider ? `${patient.insurance_provider} (${patient.insurance_pct}%)` : '—'}</div>
            <div className="k">{t('العنوان')}</div><div>{patient.address || '—'}</div>
            <div className="k">{t('عدد الزيارات')}</div><div>{patient.visits_count}</div>
            <div className="k">{t('آخر زيارة')}</div><div>{patient.last_visit ? shortDate(patient.last_visit, lang) : '—'}</div>
            <div className="k">{t('ملاحظات')}</div><div>{patient.notes || '—'}</div>
          </div>
        </div>
      ) : null}

      {tab === 'visits' ? (
        <div>
          {visits.length ? visits.map((v) => (
            <div key={v.id} className="appt-row" style={{ gridTemplateColumns: '110px 1fr auto' }}>
              <div className="small muted">{shortDate(v.started_at, lang)}</div>
              <div>
                <div style={{ fontWeight: 600 }}>{v.diagnosis || v.chief_complaint || '—'}</div>
                <div className="tiny muted">{v.doctor_ar} · {v.notes || ''}</div>
              </div>
              <StatusBadge status={v.status} />
            </div>
          )) : <Empty text={t('لا توجد زيارات')} icon="notes" />}
        </div>
      ) : null}

      {tab === 'invoices' ? (
        <table className="data">
          <thead><tr><th>{t('الفاتورة')}</th><th>{t('التاريخ')}</th><th>{t('الإجمالي')}</th><th>{t('المدفوع')}</th><th>{t('الحالة')}</th></tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="mono">{i.number}</td>
                <td>{shortDate(i.created_at, lang)}</td>
                <td className="mono">{money(i.total)}</td>
                <td className="mono">{money(i.paid)}</td>
                <td><StatusBadge status={i.status} /></td>
              </tr>
            ))}
            {!invoices.length ? <tr><td colSpan="5"><Empty text={t('لا توجد فواتير')} icon="invoice" /></td></tr> : null}
          </tbody>
        </table>
      ) : null}

      {tab === 'media' ? (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {media.length ? media.map((m) => <MediaThumb key={m.id} id={m.id} title={m.title} />)
            : <div className="small muted">{t('لا توجد صور')}</div>}
        </div>
      ) : null}
    </Modal>
  );
}

export default function Patients({ params, user }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(params.openId || null);
  const { data: rows, reload } = useApi('patients.list', { q }, [q]);

  const exportCsv = async () => {
    const header = ['code', 'name', 'phone', 'gender', 'birth_year', 'allergies', 'balance'];
    const body = (rows || []).map((p) => [p.code, p.name, p.phone, p.gender, p.birth_year, p.allergies, p.balance]);
    const res = await window.noor.csv(`patients-${todayISO()}.csv`, csv([header, ...body]));
    if (res.ok) toast.ok(`${t('تم التصدير')}: ${res.path.split('/').pop()}`); else toast.err(res.error);
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="row wrap">
        <div style={{ position: 'relative', width: 320 }}>
          <Input placeholder={t('ابحث بالاسم أو التليفون أو الكود')} value={q} onChange={(e) => setQ(e.target.value)}
            style={{ paddingInlineStart: 34 }} data-testid="patient-search" />
          <span style={{ position: 'absolute', insetInlineStart: 11, top: 10, color: 'var(--muted)' }}><Icon name="search" size={15} /></span>
        </div>
        <div className="spacer" />
        <Btn variant="ghost" icon="csv" onClick={exportCsv}>{t('تصدير CSV')}</Btn>
        <Btn variant="primary" icon="plus" onClick={() => setCreating(true)} data-testid="new-patient">{t('مريض جديد')}</Btn>
      </div>

      <Card>
        <CardHead title={`${t('المرضى')} (${(rows || []).length})`} icon="users" />
        <div className="tbl-scroll" style={{ maxHeight: 'calc(100vh - 250px)' }}>
          <table className="data">
            <thead>
              <tr><th>{t('الكود')}</th><th>{t('الاسم')}</th><th>{t('التليفون')}</th><th>{t('السن')}</th><th>{t('الزيارات')}</th><th>{t('المستحق')}</th><th>{t('آخر زيارة')}</th></tr>
            </thead>
            <tbody>
              {(rows || []).map((p) => (
                <tr key={p.id} onClick={() => setOpenId(p.id)} style={{ cursor: 'pointer' }}>
                  <td className="mono small">{p.code}</td>
                  <td>
                    <div className="row" style={{ gap: 8 }}>
                      <Avatar name={p.name} size={26} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        {p.allergies ? <div className="tiny" style={{ color: 'var(--rose)' }}>{t('حساسية')}: {p.allergies}</div> : null}
                      </div>
                    </div>
                  </td>
                  <td className="mono small">{p.phone}</td>
                  <td className="mono">{age(p.birth_year) || '—'}</td>
                  <td className="mono">{p.visits_count}</td>
                  <td className="mono" style={{ color: p.balance > 0 ? 'var(--amber)' : 'var(--muted)' }}>{money(p.balance)}</td>
                  <td className="small muted">{p.last_visit ? shortDate(p.last_visit, lang) : '—'}</td>
                </tr>
              ))}
              {!(rows || []).length ? <tr><td colSpan="7"><Empty text={t('لا توجد نتائج')} icon="users" /></td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>

      {creating ? <NewPatientModal user={user} onClose={() => setCreating(false)}
        onSaved={(p) => { setCreating(false); reload(); setOpenId(p.id); }} /> : null}
      {openId ? <PatientFile id={openId} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}
