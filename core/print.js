'use strict';
/**
 * Printable documents (A4). The same HTML is used for the on-screen preview
 * and for the PDF written by Electron's printToPDF, so what the clinic sees
 * is what gets saved and printed.
 */
const pad = (n) => String(n).padStart(2, '0');
const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const dateAr = (iso) => {
  if (!iso) return '—';
  const [d, t] = String(iso).split(' ');
  const [y, m, dd] = d.split('-');
  return `${dd}/${m}/${y}${t ? ' — ' + t.slice(0, 5) : ''}`;
};

const CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 32px 40px; font-family: 'Segoe UI', Tahoma, 'Noto Sans Arabic', Arial, sans-serif;
         color: #12202f; font-size: 12.5px; line-height: 1.65; direction: rtl; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f766e;
          padding-bottom: 12px; margin-bottom: 18px; }
  .brand { display: flex; gap: 12px; align-items: center; }
  .mark { width: 46px; height: 46px; border-radius: 12px; background: #0d1626; color: #5eead4; display: flex;
          align-items: center; justify-content: center; font-size: 22px; font-weight: 700; }
  h1 { font-size: 19px; margin: 0; letter-spacing: .2px; }
  .sub { color: #5b7186; font-size: 11px; }
  .doc-title { text-align: left; }
  .doc-title .t { font-size: 15px; font-weight: 700; color: #0f766e; }
  .doc-title .n { font-size: 11px; color: #5b7186; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 22px; margin-bottom: 16px; }
  .box { border: 1px solid #d7e3ea; border-radius: 10px; padding: 10px 12px; }
  .box .k { color: #5b7186; font-size: 10.5px; text-transform: uppercase; letter-spacing: .4px; }
  .box .v { font-weight: 600; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 14px; }
  th { background: #f0f7f7; color: #0f766e; font-size: 11px; text-align: right; padding: 8px 10px; border-bottom: 1px solid #cfe3e3; }
  td { padding: 8px 10px; border-bottom: 1px solid #e8eff3; vertical-align: top; }
  tfoot td { font-weight: 700; border-bottom: none; }
  .right { text-align: left; }
  .muted { color: #5b7186; }
  h2 { font-size: 13px; margin: 18px 0 6px; color: #0f766e; border-right: 3px solid #0f766e; padding-right: 8px; }
  .rx-item { border: 1px solid #d7e3ea; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; }
  .rx-item .drug { font-weight: 700; font-size: 13.5px; }
  .rx-item .dose { color: #41586c; font-size: 11.5px; margin-top: 2px; }
  .sign { display: flex; justify-content: space-between; margin-top: 44px; }
  .sign div { width: 42%; border-top: 1px dashed #9fb3c2; padding-top: 6px; text-align: center; color: #5b7186; font-size: 11px; }
  .foot { position: fixed; bottom: 12px; left: 0; right: 0; text-align: center; color: #7b8fa1; font-size: 10px; }
  .badge { display: inline-block; background: #ecfdf5; color: #0f766e; border-radius: 20px; padding: 2px 10px; font-size: 10.5px; font-weight: 600; }
  .alert { background: #fff7ed; border: 1px solid #fed7aa; color: #9a3412; border-radius: 8px; padding: 8px 10px; font-size: 11.5px; margin-bottom: 12px; }
  ul { margin: 4px 0 10px; padding-right: 18px; }
  li { margin-bottom: 3px; }
`;

function clinicHead(clinic, docTitle, docNumber) {
  return `<div class="head">
    <div class="brand">
      <div class="mark">ن</div>
      <div>
        <h1>${clinic.clinic_name || 'عيادة نور دنتال'}</h1>
        <div class="sub">${clinic.clinic_address || ''}</div>
        <div class="sub">${clinic.clinic_phone || ''}</div>
      </div>
    </div>
    <div class="doc-title">
      <div class="t">${docTitle}</div>
      <div class="n">${docNumber || ''}</div>
    </div>
  </div>`;
}

function patientBox(patient) {
  const age = patient.birth_year ? new Date().getFullYear() - patient.birth_year : null;
  return `<div class="grid">
    <div class="box"><div class="k">المريض</div><div class="v">${patient.name}</div>
      <div class="sub">${patient.code} · ${patient.phone || ''}${age ? ' · ' + age + ' سنة' : ''}</div></div>
    <div class="box"><div class="k">ملاحظات طبية</div><div class="v" style="font-size:12px">
      ${patient.allergies ? 'حساسية: ' + patient.allergies : 'لا حساسية مسجلة'}<br/>
      ${patient.chronic ? 'أمراض مزمنة: ' + patient.chronic : ''}</div></div>
  </div>`;
}

function prescription({ clinic, patient, doctor, visit, items }) {
  const rows = items.map((r, i) => `<div class="rx-item">
      <div class="drug">${i + 1}. ${r.drug}</div>
      <div class="dose">${[r.dose, r.freq, r.duration].filter(Boolean).join(' — ')}</div>
      ${r.instructions ? `<div class="dose muted">${r.instructions}</div>` : ''}
    </div>`).join('');
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>روشتة</title><style>${CSS}</style></head><body>
    ${clinicHead(clinic, 'روشتة طبية', 'Rx · ' + dateAr(visit && visit.started_at))}
    ${patientBox(patient)}
    ${patient.allergies ? `<div class="alert">تنبيه: المريض لديه حساسية من ${patient.allergies} — يُراجع قبل صرف أي دواء.</div>` : ''}
    ${visit && visit.diagnosis ? `<h2>التشخيص</h2><div>${visit.diagnosis}</div>` : ''}
    <h2>الأدوية</h2>
    ${rows || '<div class="muted">لا توجد أدوية مسجلة.</div>'}
    <div class="sign">
      <div>توقيع الطبيب<br/><strong>${doctor ? doctor.name_ar : ''}</strong></div>
      <div>ختم العيادة</div>
    </div>
    <div class="foot">${clinic.clinic_name || ''} — ${clinic.clinic_phone || ''}</div>
  </body></html>`;
  return { html, filename: `prescription-${patient.code}-${(visit && visit.id) || 'visit'}.pdf` };
}

function treatmentPlan({ clinic, patient, doctor, items, chart }) {
  const total = items.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + i.price * i.qty, 0);
  const rows = items.map((i) => `<tr>
      <td>${i.tooth || '—'}</td>
      <td>${i.description}</td>
      <td>${i.status === 'done' ? 'تم' : i.status === 'in_progress' ? 'جاري' : i.status === 'cancelled' ? 'ملغي' : 'مخطط'}</td>
      <td class="right">${fmt(i.price)}</td>
    </tr>`).join('');
  const chartLines = (chart || []).map((c) => `سن ${c.tooth}${c.surface !== 'whole' ? ' (' + c.surface + ')' : ''}: ${c.condition}`).join(' · ');
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>خطة علاج</title><style>${CSS}</style></head><body>
    ${clinicHead(clinic, 'خطة علاج', dateAr(new Date().toISOString().slice(0, 10)))}
    ${patientBox(patient)}
    ${chartLines ? `<h2>ملخص خريطة الأسنان</h2><div class="muted" style="font-size:11.5px">${chartLines}</div>` : ''}
    <h2>خطة العلاج</h2>
    <table><thead><tr><th>السن</th><th>الإجراء</th><th>الحالة</th><th class="right">السعر (ج.م)</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4" class="muted">لا توجد بنود</td></tr>'}</tbody>
      <tfoot><tr><td colspan="3">الإجمالي التقديري</td><td class="right">${fmt(total)}</td></tr></tfoot>
    </table>
    <div class="muted" style="font-size:11px">الأسعار تقديرية وقد تتغير حسب ما يظهر أثناء الجلسة. الخطة تُراجع مع المريض قبل البدء.</div>
    <div class="sign">
      <div>توقيع الطبيب<br/><strong>${doctor ? doctor.name_ar : ''}</strong></div>
      <div>موافقة المريض</div>
    </div>
    <div class="foot">${clinic.clinic_name || ''} — ${clinic.clinic_phone || ''}</div>
  </body></html>`;
  return { html, filename: `treatment-plan-${patient.code}.pdf` };
}

function visitReport({ clinic, patient, doctor, visit, chart, plan, rx }) {
  const chartLines = (chart || []).map((c) => `سن ${c.tooth}${c.surface !== 'whole' ? ' (' + c.surface + ')' : ''}: ${c.condition}${c.note ? ' — ' + c.note : ''}`);
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>تقرير حالة</title><style>${CSS}</style></head><body>
    ${clinicHead(clinic, 'تقرير حالة', 'Visit #' + (visit ? visit.id : ''))}
    ${patientBox(patient)}
    <div class="grid">
      <div class="box"><div class="k">الطبيب</div><div class="v">${doctor ? doctor.name_ar : ''}</div>
        <div class="sub">${doctor ? doctor.title_ar : ''}</div></div>
      <div class="box"><div class="k">تاريخ الزيارة</div><div class="v">${dateAr(visit && visit.started_at)}</div></div>
    </div>
    ${visit && visit.chief_complaint ? `<h2>الشكوى الرئيسية</h2><div>${visit.chief_complaint}</div>` : ''}
    ${visit && visit.examination ? `<h2>الفحص الإكليني</h2><div>${visit.examination}</div>` : ''}
    ${visit && visit.diagnosis ? `<h2>التشخيص</h2><div>${visit.diagnosis}</div>` : ''}
    ${chartLines.length ? `<h2>حالة الأسنان</h2><ul>${chartLines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
    ${(plan || []).length ? `<h2>خطة العلاج</h2><ul>${plan.map((p) => `<li>${p.tooth ? 'سن ' + p.tooth + ' — ' : ''}${p.description} (${fmt(p.price)} ج.م)</li>`).join('')}</ul>` : ''}
    ${(rx || []).length ? `<h2>الأدوية</h2><ul>${rx.map((r) => `<li>${r.drug} — ${[r.dose, r.freq, r.duration].filter(Boolean).join('، ')}</li>`).join('')}</ul>` : ''}
    ${visit && visit.notes ? `<h2>ملاحظات</h2><div>${visit.notes}</div>` : ''}
    <div class="sign">
      <div>توقيع الطبيب<br/><strong>${doctor ? doctor.name_ar : ''}</strong></div>
      <div>ختم العيادة</div>
    </div>
    <div class="foot">${clinic.clinic_name || ''} — ${clinic.clinic_phone || ''}</div>
  </body></html>`;
  return { html, filename: `report-${patient.code}-${(visit && visit.id) || ''}.pdf` };
}

function receipt({ clinic, invoice, patient }) {
  const items = invoice.items.map((i) => `<tr><td>${i.description}</td><td class="right">${i.qty}</td>
      <td class="right">${fmt(i.price)}</td><td class="right">${fmt(i.qty * i.price)}</td></tr>`).join('');
  const pays = invoice.payments.map((p) => `<tr><td>${dateAr(p.paid_at)}</td><td>${p.method}</td><td class="right">${fmt(p.amount)}</td></tr>`).join('');
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>إيصال</title><style>${CSS}</style></head><body>
    ${clinicHead(clinic, 'إيصال دفع', invoice.number)}
    ${patientBox(patient)}
    <h2>البنود</h2>
    <table><thead><tr><th>البند</th><th class="right">الكمية</th><th class="right">السعر</th><th class="right">الإجمالي</th></tr></thead>
      <tbody>${items}</tbody>
      <tfoot>
        <tr><td colspan="3">الإجمالي</td><td class="right">${fmt(invoice.subtotal)}</td></tr>
        ${invoice.discount ? `<tr><td colspan="3">خصم</td><td class="right">- ${fmt(invoice.discount)}</td></tr>` : ''}
        ${invoice.insurance_covered ? `<tr><td colspan="3">تأمين</td><td class="right">- ${fmt(invoice.insurance_covered)}</td></tr>` : ''}
        <tr><td colspan="3">المطلوب</td><td class="right">${fmt(invoice.total)}</td></tr>
        <tr><td colspan="3">المدفوع</td><td class="right">${fmt(invoice.paid)}</td></tr>
        <tr><td colspan="3">المتبقي</td><td class="right">${fmt(invoice.total - invoice.paid)}</td></tr>
      </tfoot>
    </table>
    <h2>سجل الدفع</h2>
    <table><thead><tr><th>التاريخ</th><th>الطريقة</th><th class="right">المبلغ</th></tr></thead><tbody>${pays || '<tr><td colspan="3" class="muted">لم يتم دفع أي مبلغ</td></tr>'}</tbody></table>
    <div class="sign"><div>المحاسب<br/><strong>الاستقبال</strong></div><div>ختم العيادة</div></div>
    <div class="foot">${clinic.clinic_name || ''} — ${clinic.clinic_phone || ''}</div>
  </body></html>`;
  return { html, filename: `receipt-${invoice.number}.pdf` };
}

function dayReport({ clinic, report }) {
  const rows = report.appointments.map((a) => `<tr><td>${a.start_at.slice(11)}</td><td>${a.patient_name}</td>
      <td>${a.doctor_ar || ''}</td><td>${a.reason || ''}</td><td>${a.status}</td></tr>`).join('');
  const rev = report.revenue.map((r) => `<tr><td>${r.method}</td><td class="right">${fmt(r.total)}</td></tr>`).join('');
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>تقرير اليوم</title><style>${CSS}</style></head><body>
    ${clinicHead(clinic, 'تقرير يوم العمل', report.date)}
    <div class="grid">
      <div class="box"><div class="k">مواعيد</div><div class="v">${report.totals.appointments} (تم ${report.totals.done})</div></div>
      <div class="box"><div class="k">إيراد اليوم</div><div class="v">${fmt(report.totals.revenue)} ج.م</div></div>
    </div>
    <h2>جدول اليوم</h2>
    <table><thead><tr><th>الساعة</th><th>المريض</th><th>الطبيب</th><th>السبب</th><th>الحالة</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>التحصيل حسب الطريقة</h2>
    <table><tbody>${rev || '<tr><td class="muted">لا يوجد تحصيل</td></tr>'}</tbody></table>
    <h2>أكثر الإجراءات</h2>
    <table><thead><tr><th>الإجراء</th><th class="right">العدد</th><th class="right">القيمة</th></tr></thead>
      <tbody>${report.items.map((i) => `<tr><td>${i.description}</td><td class="right">${i.qty}</td><td class="right">${fmt(i.total)}</td></tr>`).join('')}</tbody></table>
    <div class="foot">${clinic.clinic_name || ''} — طُبع ${dateAr(new Date().toISOString().replace('T', ' ').slice(0, 16))}</div>
  </body></html>`;
  return { html, filename: `day-report-${report.date}.pdf` };
}

module.exports = { prescription, treatmentPlan, visitReport, receipt, dayReport };
