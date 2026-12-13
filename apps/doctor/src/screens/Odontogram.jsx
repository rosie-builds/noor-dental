import React, { useMemo, useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Card, CardHead, Btn, Field, Input, Textarea, Select, Badge, useApi, useToast, Icon } from '@core/ui/components.jsx';

const CONDITIONS = [
  ['healthy', 'سليم', '#16243c'],
  ['caries', 'تسوس', '#f87171'],
  ['filled', 'حشو', '#38bdf8'],
  ['crown', 'تلبيسة', '#f0b429'],
  ['rct', 'علاج عصب', '#a78bfa'],
  ['implant', 'زراعة', '#22d3ee'],
  ['missing', 'مفقود', '#0b1322'],
  ['extract', 'للخلع', '#fb7185'],
  ['bridge', 'جسر', '#94a3b8'],
];
const PRIORITY = ['missing', 'implant', 'crown', 'rct', 'extract', 'caries', 'filled', 'bridge', 'healthy'];
const SURFACES = [
  ['whole', 'السن بالكامل'], ['O', 'سطح مضغ (O)'], ['M', 'أمامي (M)'], ['D', 'خلفي (D)'], ['B', 'دهليزي (B)'], ['L', 'لساني (L)'],
];
const TOOTH_NAMES = {
  1: 'قاطع مركزي', 2: 'قاطع جانبي', 3: 'ناب', 4: 'ضاحك أول', 5: 'ضاحك ثاني', 6: 'ضرس أول', 7: 'ضرس ثاني', 8: 'ضرس عقل',
};

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

function conditionOf(tooth, rows) {
  const mine = rows.filter((r) => r.tooth === tooth);
  if (!mine.length) return { condition: 'healthy', rows: mine };
  const whole = mine.find((r) => r.surface === 'whole');
  if (whole) return { condition: whole.condition, rows: mine };
  const worst = mine.map((r) => r.condition).sort((a, b) => PRIORITY.indexOf(a) - PRIORITY.indexOf(b))[0];
  return { condition: worst || 'healthy', rows: mine };
}

function Tooth({ x, y, w, h, upper, number, state, selected, onClick }) {
  const meta = CONDITIONS.find((c) => c[0] === state.condition) || CONDITIONS[0];
  const fill = state.condition === 'healthy' ? '#16243c' : meta[2];
  const stroke = selected ? '#2dd4bf' : state.condition === 'healthy' ? '#2a3d5c' : `${meta[2]}`;
  const rootTop = upper ? y - 18 : y + h;
  const rootDir = upper ? -1 : 1;
  return (
    <g onClick={onClick} style={{ cursor: 'pointer' }} data-testid={`tooth-${number}`}>
      {/* roots */}
      <path d={`M ${x + w * 0.28} ${y + (upper ? 0 : h)} l ${rootDir * 4} ${rootDir * 16} l ${rootDir * 3} ${-rootDir * 16} Z`}
        fill={state.condition === 'missing' ? 'transparent' : '#1b2c45'} opacity="0.9" />
      <path d={`M ${x + w * 0.6} ${y + (upper ? 0 : h)} l ${rootDir * 4} ${rootDir * 16} l ${rootDir * 3} ${-rootDir * 16} Z`}
        fill={state.condition === 'missing' ? 'transparent' : '#1b2c45'} opacity="0.9" />
      <rect x={x} y={y} width={w} height={h} rx="5" fill={state.condition === 'missing' ? 'transparent' : fill}
        stroke={stroke} strokeWidth={selected ? 2.4 : 1.2}
        strokeDasharray={state.condition === 'missing' || state.condition === 'extract' ? '4 3' : undefined} />
      {state.condition === 'missing' ? (
        <path d={`M ${x + 5} ${y + 5} L ${x + w - 5} ${y + h - 5} M ${x + w - 5} ${y + 5} L ${x + 5} ${y + h - 5}`}
          stroke="#64748b" strokeWidth="1.4" />
      ) : null}
      {state.condition === 'implant' ? (
        <>
          <circle cx={x + w / 2} cy={y + h / 2} r="6" fill="none" stroke="#0b1322" strokeWidth="1.6" />
          <path d={`M ${x + w / 2} ${y + 6} L ${x + w / 2} ${y + h - 6}`} stroke="#0b1322" strokeWidth="1.2" />
        </>
      ) : null}
      {state.condition === 'rct' ? (
        <path d={`M ${x + w / 2} ${y + 6} L ${x + w / 2} ${y + h - 6}`} stroke="#0b1322" strokeWidth="1.4" strokeDasharray="3 3" />
      ) : null}
      {state.rows.filter((r) => r.surface !== 'whole').map((r, i) => (
        <circle key={r.id} cx={x + 6 + i * 7} cy={upper ? y + h - 6 : y + 6} r="2.6"
          fill={(CONDITIONS.find((c) => c[0] === r.condition) || CONDITIONS[0])[2]} stroke="#0b1322" strokeWidth="0.6" />
      ))}
      <text x={x + w / 2} y={upper ? y - 24 : y + h + 30} textAnchor="middle" fontSize="9.5"
        fill={selected ? '#2dd4bf' : '#7e94ac'} fontFamily="Inter, sans-serif">{number}</text>
    </g>
  );
}

export default function Odontogram({ user, sel }) {
  const { t } = useI18n();
  const toast = useToast();
  const { data: rows, reload } = useApi('chart.get', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ condition: 'caries', surface: 'whole', note: '' });

  const chart = rows || [];
  const counts = useMemo(() => {
    const c = {};
    chart.forEach((r) => { c[r.condition] = (c[r.condition] || 0) + 1; });
    return c;
  }, [chart]);

  if (!sel) return null;

  const pick = (n) => {
    setSelected(n);
    const state = conditionOf(n, chart);
    setForm({ condition: state.condition === 'healthy' ? 'caries' : state.condition, surface: 'whole', note: '' });
  };

  const save = async () => {
    try {
      await window.noor.call('chart.set', {
        patientId: sel.patientId, tooth: selected, surface: form.surface, condition: form.condition,
        note: form.note, staffId: user.id, app: 'chairside',
      });
      toast.ok(`${t('تم حفظ السن')} ${selected}`);
      reload();
    } catch (e) { toast.err(e.message); }
  };

  const toothRows = selected ? chart.filter((r) => r.tooth === selected) : [];
  const q = Math.floor(selected / 10);

  return (
    <div className="grid" style={{ gridTemplateColumns: '1.7fr 1fr', alignItems: 'start', gap: 14 }}>
      <Card>
        <CardHead title={t('خريطة الأسنان')} icon="tooth"
          sub={t('اضغط على أي سن لتحديد حالته')}
          right={<Badge variant="teal">{chart.length} {t('تسجيل')}</Badge>} />
        <div className="card-body" style={{ paddingTop: 8 }}>
          <div dir="ltr" style={{ width: '100%' }}>
            <svg viewBox="0 0 660 330" style={{ width: '100%', height: 'auto' }} data-testid="odontogram">
              <line x1="330" y1="20" x2="330" y2="310" stroke="#1e2c44" strokeDasharray="4 6" />
              <line x1="20" y1="160" x2="640" y2="160" stroke="#1e2c44" strokeDasharray="4 6" />
              {UPPER.map((n, i) => {
                const group = i < 8 ? i : i + 1;
                const x = 24 + group * 36;
                return <Tooth key={n} x={x} y={52} w={28} h={46} upper number={n}
                  state={conditionOf(n, chart)} selected={selected === n} onClick={() => pick(n)} />;
              })}
              {LOWER.map((n, i) => {
                const group = i < 8 ? i : i + 1;
                const x = 24 + group * 36;
                return <Tooth key={n} x={x} y={232} w={28} h={46} upper={false} number={n}
                  state={conditionOf(n, chart)} selected={selected === n} onClick={() => pick(n)} />;
              })}
            </svg>
          </div>
          <div className="row wrap" style={{ gap: 14, marginTop: 6 }}>
            {CONDITIONS.map(([key, label, color]) => (
              <span key={key} className="row" style={{ gap: 6 }}>
                <span style={{ width: 11, height: 11, borderRadius: 3, background: key === 'healthy' ? '#16243c' : color, border: '1px solid #2a3d5c' }} />
                <span className="tiny muted">{t(label)}</span>
              </span>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid" style={{ gap: 14 }}>
        <Card>
          <CardHead title={selected ? `${t('السن')} ${selected} — ${t(TOOTH_NAMES[selected % 10] || '')}` : t('اختار سن')}
            icon="tooth" sub={selected ? `${t('ربع الفم')} ${q}` : t('من الخريطة')} />
          <div className="card-body">
            {selected ? (
              <div className="grid" style={{ gap: 12 }}>
                <Field label={t('الحالة')}>
                  <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {CONDITIONS.map(([key, label, color]) => (
                      <button key={key} onClick={() => setForm({ ...form, condition: key })}
                        className="btn sm" data-testid={`cond-${key}`}
                        style={{
                          justifyContent: 'flex-start',
                          background: form.condition === key ? `${color}26` : undefined,
                          borderColor: form.condition === key ? color : undefined,
                        }}>
                        <span style={{ width: 9, height: 9, borderRadius: 3, background: key === 'healthy' ? '#33475f' : color }} />
                        {t(label)}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label={t('السطح')}>
                  <Select value={form.surface} onChange={(e) => setForm({ ...form, surface: e.target.value })} data-testid="surface">
                    {SURFACES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
                  </Select>
                </Field>
                <Field label={t('ملاحظة')}>
                  <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t('مثال: تسوس نشط على السطح المضغ')} />
                </Field>
                <Btn variant="primary" icon="check" onClick={save} data-testid="save-tooth">{t('حفظ السن')}</Btn>

                {toothRows.length ? (
                  <div>
                    <div className="tiny muted" style={{ marginBottom: 6 }}>{t('المسجل على السن')}</div>
                    {toothRows.map((r) => (
                      <div key={r.id} className="row small" style={{ padding: '6px 0', borderBottom: '1px dashed var(--line-soft)' }}>
                        <Badge variant="grey">{t((CONDITIONS.find((c) => c[0] === r.condition) || [])[1] || r.condition)}</Badge>
                        <span className="tiny muted">{t((SURFACES.find((s) => s[0] === r.surface) || [])[1] || r.surface)}</span>
                        {r.note ? <span className="tiny muted">· {r.note}</span> : null}
                        <div className="spacer" />
                        <button className="btn sm ghost" onClick={async () => {
                          await window.noor.call('chart.set', { patientId: sel.patientId, tooth: r.tooth, surface: r.surface, condition: 'healthy', staffId: user.id });
                          reload();
                        }} title={t('حذف')}><Icon name="trash" size={13} /></button>
                      </div>
                    ))}
                  </div>
                ) : <div className="tiny muted">{t('مفيش حاجة مسجلة على السن ده')}</div>}
              </div>
            ) : <div className="small muted">{t('اضغط على سن من الخريطة عشان تسجل حالته')}</div>}
          </div>
        </Card>

        <Card>
          <CardHead title={t('ملخص')} icon="chart" />
          <div className="card-body">
            {CONDITIONS.filter(([k]) => k !== 'healthy').map(([key, label, color]) => (
              <div key={key} className="row" style={{ padding: '4px 0' }}>
                <span style={{ width: 9, height: 9, borderRadius: 3, background: color }} />
                <span className="small">{t(label)}</span>
                <div className="spacer" />
                <span className="mono small">{counts[key] || 0}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
