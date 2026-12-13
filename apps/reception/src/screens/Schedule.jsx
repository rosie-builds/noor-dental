import React, { useMemo, useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import {
  Card, CardHead, Btn, Seg, Modal, Field, Input, Select, Textarea, StatusBadge, Empty, Icon, Avatar, useApi, useToast,
} from '@core/ui/components.jsx';
import { time, todayISO, addDays, startOfWeek, dayName, shortDate, age } from '@core/ui/helpers.js';

const KINDS = [
  ['exam', 'فحص'], ['cleaning', 'تنظيف'], ['filling', 'حشو'], ['rct', 'علاج عصب'],
  ['surgery', 'جراحة'], ['followup', 'متابعة'], ['ortho', 'تقويم'], ['pediatric', 'أطفال'],
];
const SLOTS = (() => {
  const out = [];
  for (let h = 9; h <= 20; h += 1) {
    for (const m of [0, 15, 30, 45]) out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
  return out;
})();

function BookingModal({ initial, user, onClose, onSaved }) {
  const { t } = useI18n();
  const toast = useToast();
  const [q, setQ] = useState('');
  const { data: patients } = useApi('patients.list', { q }, [q]);
  const { data: staff } = useApi('staff.list');
  const { data: chairs } = useApi('chairs.list');
  const [form, setForm] = useState({
    patientId: initial.patientId || null,
    doctorId: 1, chairId: 1,
    date: initial.date || todayISO(), time: initial.time || '10:00',
    durationMin: 30, kind: 'exam', reason: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const doctors = (staff || []).filter((s) => s.role === 'doctor');
  const selected = (patients || []).find((p) => p.id === form.patientId);

  const save = async () => {
    if (!form.patientId) { toast.err(t('اختر المريض الأول')); return; }
    setBusy(true);
    try {
      const appt = await window.noor.call('appointments.create', {
        ...form, startAt: `${form.date} ${form.time}`, staffId: user.id, app: 'reception',
      });
      toast.ok(`${t('تم حجز الموعد')} — ${time(appt.start_at)}`);
      onSaved(appt);
    } catch (e) { toast.err(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={t('موعد جديد')} icon="calendar" onClose={onClose}
      footer={<><Btn variant="primary" icon="check" onClick={save} disabled={busy} data-testid="save-booking">{t('حفظ الموعد')}</Btn>
        <Btn variant="ghost" onClick={onClose}>{t('إلغاء')}</Btn></>}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="grid" style={{ gap: 10 }}>
          <Field label={t('ابحث عن المريض')}>
            <Input placeholder={t('الاسم أو التليفون أو الكود')} value={q} onChange={(e) => setQ(e.target.value)} data-testid="booking-search" />
          </Field>
          <div className="card" style={{ maxHeight: 232, overflowY: 'auto', padding: 6 }}>
            {(patients || []).slice(0, 30).map((p) => (
              <button key={p.id} onClick={() => set('patientId', p.id)}
                className="row" style={{
                  width: '100%', textAlign: 'start', padding: '8px 9px', borderRadius: 9, border: 'none', cursor: 'pointer',
                  background: form.patientId === p.id ? 'rgba(45,212,191,.14)' : 'transparent', color: 'inherit',
                }}>
                <Avatar name={p.name} size={28} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{p.name}</div>
                  <div className="tiny muted">{p.code} · {p.phone}</div>
                </div>
              </button>
            ))}
            {!(patients || []).length ? <div className="small muted" style={{ padding: 10 }}>{t('لا توجد نتائج')}</div> : null}
          </div>
          {selected ? (
            <div className="alert-box info small">
              {selected.name} · {selected.phone}
              {selected.allergies ? ` · ${t('حساسية')}: ${selected.allergies}` : ''}
            </div>
          ) : null}
        </div>

        <div className="grid" style={{ gap: 10 }}>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label={t('التاريخ')}><Input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} data-testid="booking-date" /></Field>
            <Field label={t('الوقت')}>
              <Select value={form.time} onChange={(e) => set('time', e.target.value)} data-testid="booking-time">
                {SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label={t('الطبيب')}>
              <Select value={form.doctorId} onChange={(e) => set('doctorId', Number(e.target.value))}>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.name_ar}</option>)}
              </Select>
            </Field>
            <Field label={t('الكرسي')}>
              <Select value={form.chairId} onChange={(e) => set('chairId', Number(e.target.value))}>
                {(chairs || []).map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label={t('المدة (دقيقة)')}>
              <Select value={form.durationMin} onChange={(e) => set('durationMin', Number(e.target.value))}>
                {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </Field>
            <Field label={t('نوع الزيارة')}>
              <Select value={form.kind} onChange={(e) => set('kind', e.target.value)}>
                {KINDS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t('السبب')}><Textarea value={form.reason} onChange={(e) => set('reason', e.target.value)} placeholder={t('شكوى المريض أو سبب الزيارة')} /></Field>
        </div>
      </div>
    </Modal>
  );
}

function AppointmentDetail({ appt, user, onClose, onChanged }) {
  const { t } = useI18n();
  const toast = useToast();
  const act = async (status) => {
    try {
      await window.noor.call('appointments.status', { id: appt.id, status, staffId: user.id, app: 'reception' });
      toast.ok(t('تم تحديث الموعد'));
      onChanged();
      onClose();
    } catch (e) { toast.err(e.message); }
  };
  return (
    <Modal title={`${t('موعد')} — ${appt.patient_name}`} icon="calendar" onClose={onClose} size="slim"
      footer={<>
        {appt.status === 'booked' ? <Btn icon="check" onClick={() => act('waiting')}>{t('وصل')}</Btn> : null}
        {appt.status !== 'cancelled' && appt.status !== 'done' ? <Btn variant="danger" icon="x" onClick={() => act('cancelled')}>{t('إلغاء الموعد')}</Btn> : null}
        <div className="spacer" />
        <Btn variant="ghost" onClick={onClose}>{t('إغلاق')}</Btn>
      </>}>
      <div className="kv">
        <div className="k">{t('المريض')}</div><div>{appt.patient_name} <span className="muted small">({appt.patient_code})</span></div>
        <div className="k">{t('التليفون')}</div><div className="mono">{appt.patient_phone}</div>
        <div className="k">{t('التاريخ')}</div><div>{appt.start_at.slice(0, 10)} · {time(appt.start_at)} — {time(appt.end_at)}</div>
        <div className="k">{t('الطبيب')}</div><div>{appt.doctor_ar}</div>
        <div className="k">{t('الكرسي')}</div><div>{appt.chair_ar}</div>
        <div className="k">{t('السبب')}</div><div>{appt.reason || '—'}</div>
        <div className="k">{t('الحالة')}</div><div><StatusBadge status={appt.status} /></div>
      </div>
    </Modal>
  );
}

export default function Schedule({ user }) {
  const { t, lang } = useI18n();
  const [view, setView] = useState('day');
  const [date, setDate] = useState(todayISO());
  const [booking, setBooking] = useState(null);
  const [detail, setDetail] = useState(null);

  const range = useMemo(() => {
    if (view === 'day') return { from: `${date} 00:00`, to: `${date} 23:59` };
    if (view === 'week') {
      const s = startOfWeek(date);
      return { from: `${s} 00:00`, to: `${addDays(s, 6)} 23:59` };
    }
    const y = Number(date.slice(0, 4));
    const m = Number(date.slice(5, 7));
    const lastDay = new Date(y, m, 0);
    return { from: `${date.slice(0, 7)}-01 00:00`, to: `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')} 23:59` };
  }, [view, date]);

  const { data: appts, reload } = useApi('appointments.range', range, [view, date]);
  const list = appts || [];

  const monthDays = useMemo(() => {
    const y = Number(date.slice(0, 4));
    const m = Number(date.slice(5, 7));
    const first = new Date(y, m - 1, 1);
    const startPad = first.getDay();
    const days = new Date(y, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < startPad; i += 1) cells.push(null);
    for (let d = 1; d <= days; d += 1) {
      cells.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [date]);

  const byDay = useMemo(() => {
    const map = {};
    list.forEach((a) => { const d = a.start_at.slice(0, 10); (map[d] = map[d] || []).push(a); });
    return map;
  }, [list]);

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="row wrap">
        <Seg value={view} onChange={setView} options={[{ value: 'day', label: t('اليوم') }, { value: 'week', label: t('الأسبوع') }, { value: 'month', label: t('الشهر') }]} />
        <div className="row" style={{ gap: 6 }}>
          <Btn size="sm" variant="ghost" icon="arrow" style={{ transform: 'scaleX(-1)' }} onClick={() => setDate(addDays(date, view === 'day' ? -1 : view === 'week' ? -7 : -30))} />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 150 }} data-testid="schedule-date" />
          <Btn size="sm" variant="ghost" icon="arrow" onClick={() => setDate(addDays(date, view === 'day' ? 1 : view === 'week' ? 7 : 30))} />
          <Btn size="sm" variant="ghost" onClick={() => setDate(todayISO())}>{t('اليوم')}</Btn>
        </div>
        <div className="spacer" />
        <Btn variant="primary" icon="plus" onClick={() => setBooking({ date, time: '10:00' })} data-testid="new-appointment">{t('موعد جديد')}</Btn>
      </div>

      {view === 'day' ? (
        <Card>
          <CardHead title={`${dayName(date, lang)} · ${shortDate(date, lang)}`} icon="calendar"
            right={<span className="badge grey">{list.length} {t('موعد')}</span>} />
          <div className="card-body" data-testid="day-grid">
            {list.length ? list.map((a) => (
              <div key={a.id} className={`appt-row ${a.status === 'in_chair' ? 'active' : ''}`}
                onClick={() => setDetail(a)} style={{ cursor: 'pointer' }}>
                <div className="vstack">
                  <div className="slot" style={{ color: 'var(--teal)', fontSize: 14 }}>{time(a.start_at)}</div>
                  <div className="tiny muted">{time(a.end_at)}</div>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <Avatar name={a.patient_name} size={26} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{a.patient_name}</div>
                      <div className="tiny muted">{a.patient_code} · {a.doctor_ar} · {a.chair_ar}</div>
                    </div>
                  </div>
                  {a.reason ? <div className="small muted" style={{ marginTop: 4 }}>{a.reason}</div> : null}
                </div>
                <StatusBadge status={a.status} />
              </div>
            )) : <Empty text={t('لا توجد مواعيد في اليوم ده')} icon="calendar" />}
          </div>
        </Card>
      ) : null}

      {view === 'week' ? (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: 10 }}>
          {Array.from({ length: 7 }).map((_, i) => {
            const d = addDays(startOfWeek(date), i);
            const items = byDay[d] || [];
            return (
              <Card key={d} style={{ minHeight: 320 }}>
                <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--line-soft)' }}>
                  <div className="small" style={{ fontWeight: 600 }}>{dayName(d, lang)}</div>
                  <div className="tiny muted">{shortDate(d, lang)}</div>
                </div>
                <div style={{ padding: 8 }}>
                  {items.map((a) => (
                    <button key={a.id} onClick={() => setDetail(a)} style={{
                      display: 'block', width: '100%', textAlign: 'start', marginBottom: 6, padding: '7px 8px',
                      borderRadius: 9, border: '1px solid var(--line-soft)', background: 'rgba(255,255,255,.02)',
                      color: 'inherit', cursor: 'pointer',
                    }}>
                      <div className="slot" style={{ fontSize: 11, color: 'var(--teal)' }}>{time(a.start_at)}</div>
                      <div style={{ fontSize: 11.5, fontWeight: 600, marginTop: 1 }}>{a.patient_name}</div>
                      <div className="tiny muted">{a.doctor_ar}</div>
                    </button>
                  ))}
                  {!items.length ? <div className="tiny muted" style={{ padding: 6 }}>—</div> : null}
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {view === 'month' ? (
        <Card>
          <div className="card-body">
            <div className="grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
              {['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map((d) => (
                <div key={d} className="tiny muted" style={{ textAlign: 'center', paddingBottom: 4 }}>{t(d)}</div>
              ))}
              {monthDays.map((d, i) => (
                <div key={d || `pad-${i}`} onClick={() => { if (d) { setDate(d); setView('day'); } }}
                  style={{
                    minHeight: 78, borderRadius: 10, padding: 7, cursor: d ? 'pointer' : 'default',
                    border: `1px solid ${d === todayISO() ? 'rgba(45,212,191,.5)' : 'var(--line-soft)'}`,
                    background: d && byDay[d] ? 'rgba(45,212,191,.05)' : 'transparent',
                  }}>
                  {d ? (
                    <>
                      <div className="tiny" style={{ fontWeight: 600, color: d === todayISO() ? 'var(--teal)' : 'var(--text-2)' }}>{Number(d.slice(8))}</div>
                      {(byDay[d] || []).slice(0, 3).map((a) => (
                        <div key={a.id} className="tiny" style={{ color: 'var(--muted)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {time(a.start_at)} {a.patient_name}
                        </div>
                      ))}
                      {(byDay[d] || []).length > 3 ? <div className="tiny" style={{ color: 'var(--teal)' }}>+{(byDay[d] || []).length - 3}</div> : null}
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </Card>
      ) : null}

      {booking ? <BookingModal initial={booking} user={user} onClose={() => setBooking(null)}
        onSaved={() => { setBooking(null); reload(); }} /> : null}
      {detail ? <AppointmentDetail appt={detail} user={user} onClose={() => setDetail(null)} onChanged={reload} /> : null}
    </div>
  );
}
