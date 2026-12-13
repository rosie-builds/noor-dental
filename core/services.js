'use strict';
/**
 * Noor Dental Suite :: shared service layer.
 *
 * Every screen in all three programs calls these functions through one IPC
 * channel, so the reception, chairside and assistant apps always read and
 * write the same rows. Pure Node (no Electron imports) so it can be tested
 * head-less.
 */
const fs = require('fs');
const path = require('path');
const dbmod = require('./db');

const pad = (n) => String(n).padStart(2, '0');
const now = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const today = () => now().slice(0, 10);
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

function log(staffId, app, action, entity, entityId, detail) {
  dbmod.get().prepare('INSERT INTO activity (at,staff_id,app,action,entity,entity_id,detail) VALUES (?,?,?,?,?,?,?)')
    .run(now(), staffId || null, app || null, action, entity || null, entityId || null, detail || null);
}

function fail(message, code) {
  const e = new Error(message);
  e.code = code || 'APP_ERROR';
  throw e;
}

const PATIENT_SELECT = `SELECT p.*,
    (SELECT COUNT(*) FROM visits v WHERE v.patient_id = p.id) AS visits_count,
    (SELECT MAX(start_at) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'done') AS last_visit,
    (SELECT COALESCE(SUM(i.total - i.paid), 0) FROM invoices i WHERE i.patient_id = p.id AND i.status != 'void') AS balance
  FROM patients p`;

/* ------------------------------------------------------------------ session */
function login({ role, pin, staffId }) {
  const db = dbmod.get();
  let staff = db.prepare('SELECT * FROM staff WHERE role = ? AND active = 1').all(role);
  if (staffId) staff = staff.filter((s) => s.id === Number(staffId));
  const found = staff.find((s) => s.pin === String(pin));
  if (!found) fail('PIN غير صحيح', 'BAD_PIN');
  log(found.id, role === 'reception' ? 'reception' : role === 'assistant' ? 'assistant' : 'chairside', 'session.login', 'staff', found.id, found.name_ar);
  return found;
}

function staffList() {
  return dbmod.get().prepare('SELECT id,name_ar,name_en,role,title_ar,title_en,color FROM staff WHERE active = 1').all();
}

function meta() {
  const rows = dbmod.get().prepare('SELECT key,value FROM meta').all();
  const out = {};
  rows.forEach((r) => { out[r.key] = r.value; });
  return out;
}

function chairs() {
  return dbmod.get().prepare('SELECT * FROM chairs WHERE active = 1 ORDER BY id').all();
}

/* ----------------------------------------------------------------- patients */
function patientsList({ q, limit } = {}) {
  const db = dbmod.get();
  if (q && q.trim()) {
    const like = `%${q.trim()}%`;
    return db.prepare(`${PATIENT_SELECT} WHERE p.name LIKE ? OR p.phone LIKE ? OR p.code LIKE ? ORDER BY p.id DESC LIMIT ?`)
      .all(like, like, like, limit || 100);
  }
  return db.prepare(`${PATIENT_SELECT} ORDER BY p.id DESC LIMIT ?`).all(limit || 100);
}

function patientGet({ id }) {
  const db = dbmod.get();
  const patient = db.prepare(`${PATIENT_SELECT} WHERE p.id = ?`).get(id);
  if (!patient) fail('المريض غير موجود', 'NOT_FOUND');
  const visits = db.prepare(`SELECT v.*, s.name_ar AS doctor_ar FROM visits v LEFT JOIN staff s ON s.id = v.doctor_id
    WHERE v.patient_id = ? ORDER BY v.started_at DESC`).all(id);
  const appointments = db.prepare(`SELECT a.*, s.name_ar AS doctor_ar FROM appointments a LEFT JOIN staff s ON s.id = a.doctor_id
    WHERE a.patient_id = ? ORDER BY a.start_at DESC LIMIT 20`).all(id);
  const invoices = db.prepare('SELECT * FROM invoices WHERE patient_id = ? ORDER BY id DESC').all(id);
  const media = db.prepare('SELECT id,kind,title,note,taken_at FROM media WHERE patient_id = ? ORDER BY taken_at DESC').all(id);
  const rx = db.prepare('SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY id DESC').all(id);
  return { patient, visits, appointments, invoices, media, rx };
}

function patientCreate(data) {
  const db = dbmod.get();
  if (!data.name || !data.name.trim()) fail('اسم المريض مطلوب', 'VALIDATION');
  if (!data.phone || !data.phone.trim()) fail('رقم التليفون مطلوب', 'VALIDATION');
  const tx = db.transaction(() => {
    const next = (db.prepare('SELECT COALESCE(MAX(id),0) AS m FROM patients').get().m || 0) + 1;
    const code = `ND-${1000 + next}`;
    const info = db.prepare(`INSERT INTO patients
      (code,name,phone,gender,birth_year,address,national_id,blood_type,allergies,chronic,notes,insurance_provider,insurance_policy,insurance_pct,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(code, data.name.trim(), data.phone.trim(), data.gender || null, data.birth_year || null, data.address || null,
        data.national_id || null, data.blood_type || null, data.allergies || null, data.chronic || null, data.notes || null,
        data.insurance_provider || null, data.insurance_policy || null, Number(data.insurance_pct) || 0, now());
    log(data.staffId, data.app || 'reception', 'patient.created', 'patient', info.lastInsertRowid, `${data.name} — ${code}`);
    return db.prepare(`${PATIENT_SELECT} WHERE p.id = ?`).get(info.lastInsertRowid);
  });
  return tx();
}

function patientUpdate({ id, ...data }) {
  const db = dbmod.get();
  const fields = ['name', 'phone', 'gender', 'birth_year', 'address', 'national_id', 'blood_type', 'allergies', 'chronic', 'notes',
    'insurance_provider', 'insurance_policy', 'insurance_pct'];
  const sets = [];
  const vals = [];
  fields.forEach((f) => {
    if (data[f] !== undefined) { sets.push(`${f} = ?`); vals.push(data[f]); }
  });
  if (!sets.length) return patientGet({ id }).patient;
  vals.push(id);
  db.prepare(`UPDATE patients SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  log(data.staffId, data.app, 'patient.updated', 'patient', id, null);
  return db.prepare(`${PATIENT_SELECT} WHERE p.id = ?`).get(id);
}

/* ------------------------------------------------------------- appointments */
const APP_SELECT = `SELECT a.*, p.name AS patient_name, p.phone AS patient_phone, p.code AS patient_code,
    s.name_ar AS doctor_ar, s.name_en AS doctor_en, c.name_ar AS chair_ar, c.name_en AS chair_en
  FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  LEFT JOIN staff s ON s.id = a.doctor_id
  LEFT JOIN chairs c ON c.id = a.chair_id`;

function appointmentsRange({ from, to, doctorId }) {
  const db = dbmod.get();
  const args = [from, to];
  let sql = `${APP_SELECT} WHERE a.start_at >= ? AND a.start_at <= ?`;
  if (doctorId) { sql += ' AND a.doctor_id = ?'; args.push(doctorId); }
  sql += ' ORDER BY a.start_at';
  return db.prepare(sql).all(...args);
}

function appointmentsCreate(data) {
  const db = dbmod.get();
  const start = data.startAt;
  const dur = Number(data.durationMin) || 30;
  const [d, t] = start.split(' ');
  const [hh, mm] = t.split(':').map(Number);
  const endDate = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), hh, mm + dur);
  const end = `${endDate.getFullYear()}-${pad(endDate.getMonth() + 1)}-${pad(endDate.getDate())} ${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`;

  const clash = db.prepare(`SELECT a.*, p.name AS patient_name, s.name_ar AS doctor_ar FROM appointments a
      JOIN patients p ON p.id = a.patient_id LEFT JOIN staff s ON s.id = a.doctor_id
      WHERE a.status NOT IN ('cancelled','no_show') AND a.start_at < ? AND a.end_at > ?
        AND (a.doctor_id = ? OR a.chair_id = ?) LIMIT 1`)
    .get(end, start, data.doctorId || -1, data.chairId || -1);
  if (clash) {
    fail(`تعارض في الموعد — ${clash.patient_name} محجوز ${clash.start_at.slice(11)} مع ${clash.doctor_ar || ''}`.trim(), 'CONFLICT');
  }
  const info = db.prepare(`INSERT INTO appointments (patient_id,doctor_id,chair_id,start_at,end_at,kind,reason,notes,status,created_at,created_by)
    VALUES (?,?,?,?,?,?,?,?,'booked',?,?)`)
    .run(data.patientId, data.doctorId || null, data.chairId || null, start, end, data.kind || 'exam', data.reason || null,
      data.notes || null, now(), data.staffId || null);
  const patient = db.prepare('SELECT name FROM patients WHERE id = ?').get(data.patientId);
  log(data.staffId, data.app || 'reception', 'appointment.created', 'appointment', info.lastInsertRowid, `${patient ? patient.name : ''} — ${start}`);
  return db.prepare(`${APP_SELECT} WHERE a.id = ?`).get(info.lastInsertRowid);
}

function appointmentStatus({ id, status, staffId, app }) {
  const db = dbmod.get();
  const current = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
  if (!current) fail('الموعد غير موجود', 'NOT_FOUND');
  const arrivedAt = status === 'waiting' || status === 'in_chair'
    ? (current.arrived_at || now())
    : current.arrived_at;
  db.prepare('UPDATE appointments SET status = ?, arrived_at = ? WHERE id = ?').run(status, arrivedAt, id);
  log(staffId, app, `appointment.${status}`, 'appointment', id, null);
  return db.prepare(`${APP_SELECT} WHERE a.id = ?`).get(id);
}

function appointmentsQueue() {
  const db = dbmod.get();
  return db.prepare(`${APP_SELECT} WHERE date(a.start_at) = date('now','localtime')
      AND a.status IN ('arrived','waiting','in_chair') ORDER BY a.start_at`).all()
    .map((a) => {
      const prep = db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(done),0) AS done FROM prep_checks WHERE appointment_id = ?').get(a.id);
      const notes = db.prepare('SELECT COUNT(*) AS c FROM notes WHERE appointment_id = ?').get(a.id).c;
      const unseen = db.prepare('SELECT COUNT(*) AS c FROM notes WHERE appointment_id = ? AND seen_at IS NULL').get(a.id).c;
      return { ...a, prep_total: prep.total, prep_done: prep.done, notes_count: notes, notes_unseen: unseen };
    });
}

function appointmentsUpcoming({ days = 3 } = {}) {
  const db = dbmod.get();
  return db.prepare(`${APP_SELECT} WHERE date(a.start_at) > date('now','localtime')
      AND date(a.start_at) <= date('now','localtime', ?) AND a.status = 'booked' ORDER BY a.start_at`).all(`+${days} days`);
}

function appointmentCancel({ id, staffId, app }) {
  return appointmentStatus({ id, status: 'cancelled', staffId, app });
}

/* ------------------------------------------------------------------ visits */
function visitOpen({ patientId, doctorId, appointmentId, staffId }) {
  const db = dbmod.get();
  const existing = db.prepare("SELECT * FROM visits WHERE patient_id = ? AND status = 'open'").get(patientId);
  if (existing) return existing;
  const info = db.prepare(`INSERT INTO visits (patient_id,doctor_id,appointment_id,started_at,status) VALUES (?,?,?,?,'open')`)
    .run(patientId, doctorId || null, appointmentId || null, now());
  log(staffId, 'chairside', 'visit.opened', 'visit', info.lastInsertRowid, null);
  if (appointmentId) db.prepare("UPDATE appointments SET status = 'in_chair' WHERE id = ?").run(appointmentId);
  return db.prepare('SELECT * FROM visits WHERE id = ?').get(info.lastInsertRowid);
}

function visitGet({ id }) {
  const db = dbmod.get();
  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get(id);
  if (!visit) fail('الزيارة غير موجودة', 'NOT_FOUND');
  return visit;
}

function visitUpdate({ id, ...data }) {
  const db = dbmod.get();
  const fields = ['chief_complaint', 'examination', 'diagnosis', 'notes'];
  const sets = [];
  const vals = [];
  fields.forEach((f) => { if (data[f] !== undefined) { sets.push(`${f} = ?`); vals.push(data[f]); } });
  if (sets.length) { vals.push(id); db.prepare(`UPDATE visits SET ${sets.join(', ')} WHERE id = ?`).run(...vals); }
  log(data.staffId, 'chairside', 'visit.updated', 'visit', id, null);
  return visitGet({ id });
}

function visitClose({ id, staffId }) {
  const db = dbmod.get();
  db.prepare("UPDATE visits SET status = 'closed', ended_at = ? WHERE id = ?").run(now(), id);
  const v = db.prepare('SELECT appointment_id FROM visits WHERE id = ?').get(id);
  if (v && v.appointment_id) db.prepare("UPDATE appointments SET status = 'done' WHERE id = ?").run(v.appointment_id);
  log(staffId, 'chairside', 'visit.closed', 'visit', id, null);
  return visitGet({ id });
}

function visitCurrent({ doctorId }) {
  const db = dbmod.get();
  return db.prepare(`SELECT v.*, p.name AS patient_name, p.code AS patient_code FROM visits v
      JOIN patients p ON p.id = v.patient_id
      WHERE v.status = 'open' ${doctorId ? 'AND v.doctor_id = ' + Number(doctorId) : ''}
      ORDER BY v.started_at DESC LIMIT 1`).get() || null;
}

/* -------------------------------------------------------------- odontogram */
function chartGet({ patientId }) {
  return dbmod.get().prepare('SELECT * FROM tooth_chart WHERE patient_id = ? ORDER BY tooth').all(patientId);
}

function chartSet({ patientId, tooth, surface, condition, note, staffId, app }) {
  const db = dbmod.get();
  if (condition === 'healthy' || !condition) {
    db.prepare('DELETE FROM tooth_chart WHERE patient_id = ? AND tooth = ? AND surface = ?').run(patientId, tooth, surface || 'whole');
  } else {
    db.prepare(`INSERT INTO tooth_chart (patient_id,tooth,surface,condition,note,updated_at,updated_by)
        VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(patient_id,tooth,surface) DO UPDATE SET condition = excluded.condition,
          note = COALESCE(excluded.note, tooth_chart.note), updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
      .run(patientId, tooth, surface || 'whole', condition, note || null, now(), staffId || null);
  }
  log(staffId, app || 'chairside', 'chart.updated', 'patient', patientId, `سن ${tooth} → ${condition}`);
  return chartGet({ patientId });
}

/* --------------------------------------------------------- treatment plans */
function planList({ patientId }) {
  return dbmod.get().prepare(`SELECT t.*, pr.name_ar AS proc_ar, pr.name_en AS proc_en, pr.code AS proc_code
      FROM plan_items t LEFT JOIN procedures pr ON pr.id = t.procedure_id
      WHERE t.patient_id = ? ORDER BY CASE t.status WHEN 'in_progress' THEN 0 WHEN 'planned' THEN 1 ELSE 2 END, t.id`).all(patientId);
}

function planAdd({ patientId, visitId, procedureId, tooth, description, price, qty, staffId }) {
  const db = dbmod.get();
  let desc = description;
  let p = price;
  if (procedureId) {
    const proc = db.prepare('SELECT * FROM procedures WHERE id = ?').get(procedureId);
    if (!proc) fail('الإجراء غير موجود', 'NOT_FOUND');
    desc = desc || proc.name_ar;
    p = price === undefined || price === null ? proc.price : price;
  }
  if (!desc) fail('وصف الإجراء مطلوب', 'VALIDATION');
  const info = db.prepare('INSERT INTO plan_items (patient_id,visit_id,procedure_id,tooth,description,price,qty,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(patientId, visitId || null, procedureId || null, tooth || null, desc, money(p || 0), Number(qty) || 1, 'planned', now());
  log(staffId, 'chairside', 'plan.added', 'plan_item', info.lastInsertRowid, desc);
  return planList({ patientId });
}

function planStatus({ id, status, staffId }) {
  const db = dbmod.get();
  db.prepare('UPDATE plan_items SET status = ? WHERE id = ?').run(status, id);
  const item = db.prepare('SELECT patient_id FROM plan_items WHERE id = ?').get(id);
  log(staffId, 'chairside', `plan.${status}`, 'plan_item', id, null);
  return planList({ patientId: item.patient_id });
}

function planRemove({ id, staffId }) {
  const db = dbmod.get();
  const item = db.prepare('SELECT patient_id FROM plan_items WHERE id = ?').get(id);
  db.prepare('DELETE FROM plan_items WHERE id = ?').run(id);
  log(staffId, 'chairside', 'plan.removed', 'plan_item', id, null);
  return planList({ patientId: item.patient_id });
}

function proceduresList() {
  return dbmod.get().prepare('SELECT * FROM procedures ORDER BY category, id').all();
}

/* ------------------------------------------------------------ prescriptions */
function rxList({ patientId }) {
  return dbmod.get().prepare('SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY id DESC').all(patientId);
}

function rxAdd(data) {
  const db = dbmod.get();
  if (!data.drug) fail('اسم الدواء مطلوب', 'VALIDATION');
  const info = db.prepare(`INSERT INTO prescriptions (patient_id,visit_id,doctor_id,drug,dose,freq,duration,instructions,created_at)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(data.patientId, data.visitId || null, data.doctorId || null, data.drug, data.dose || null, data.freq || null,
      data.duration || null, data.instructions || null, now());
  log(data.staffId, 'chairside', 'rx.added', 'prescription', info.lastInsertRowid, data.drug);
  return rxList({ patientId: data.patientId });
}

function rxRemove({ id, patientId, staffId }) {
  dbmod.get().prepare('DELETE FROM prescriptions WHERE id = ?').run(id);
  log(staffId, 'chairside', 'rx.removed', 'prescription', id, null);
  return rxList({ patientId });
}

/* ----------------------------------------------------------------- billing */
function invoiceNumber(db) {
  const ym = today().slice(2, 4) + today().slice(5, 7);
  const row = db.prepare(`SELECT COUNT(*) AS c FROM invoices WHERE number LIKE ?`).get(`INV-${ym}-%`);
  return `INV-${ym}-${String(row.c + 1).padStart(3, '0')}`;
}

function invoiceRows(db, where = '', args = []) {
  return db.prepare(`SELECT i.*, p.name AS patient_name, p.code AS patient_code, p.phone AS patient_phone
      FROM invoices i JOIN patients p ON p.id = i.patient_id ${where} ORDER BY i.id DESC`).all(...args);
}

function billingList({ status, q } = {}) {
  const db = dbmod.get();
  const clauses = [];
  const args = [];
  if (status && status !== 'all') { clauses.push('i.status = ?'); args.push(status); }
  if (q && q.trim()) { clauses.push('(p.name LIKE ? OR i.number LIKE ?)'); const like = `%${q.trim()}%`; args.push(like, like); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return invoiceRows(db, where, args);
}

function billingGet({ id }) {
  const db = dbmod.get();
  const invoice = db.prepare(`SELECT i.*, p.name AS patient_name, p.code AS patient_code, p.phone AS patient_phone,
      p.insurance_provider, p.insurance_pct FROM invoices i JOIN patients p ON p.id = i.patient_id WHERE i.id = ?`).get(id);
  if (!invoice) fail('الفاتورة غير موجودة', 'NOT_FOUND');
  invoice.items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(id);
  invoice.payments = db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY id').all(id);
  return invoice;
}

function billingCreate(data) {
  const db = dbmod.get();
  const items = (data.items || []).filter((i) => i.description && Number(i.price) >= 0);
  if (!items.length) fail('الفاتورة لازم يكون فيها بند واحد على الأقل', 'VALIDATION');
  const tx = db.transaction(() => {
    const subtotal = items.reduce((s, i) => s + Number(i.qty || 1) * Number(i.price || 0), 0);
    const discount = Number(data.discount) || 0;
    const pct = Number(data.insurancePct) || 0;
    const insurance = Math.round(((subtotal - discount) * pct) / 100);
    const total = money(subtotal - discount - insurance);
    const number = invoiceNumber(db);
    const info = db.prepare(`INSERT INTO invoices (number,patient_id,visit_id,subtotal,discount,insurance_covered,total,paid,status,note,created_at,created_by)
      VALUES (?,?,?,?,?,?,?,0,'unpaid',?,?,?)`)
      .run(number, data.patientId, data.visitId || null, money(subtotal), money(discount), money(insurance), total,
        data.note || null, now(), data.staffId || null);
    const id = info.lastInsertRowid;
    items.forEach((i) => db.prepare('INSERT INTO invoice_items (invoice_id,description,qty,price) VALUES (?,?,?,?)')
      .run(id, i.description, Number(i.qty) || 1, money(i.price)));
    log(data.staffId, data.app || 'chairside', 'invoice.created', 'invoice', id, `${number} — ${total} ج.م`);
    return billingGet({ id });
  });
  return tx();
}

function billingPay({ invoiceId, amount, method, reference, staffId, app }) {
  const db = dbmod.get();
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  if (!inv) fail('الفاتورة غير موجودة', 'NOT_FOUND');
  const amt = money(amount);
  if (!(amt > 0)) fail('المبلغ لازم يكون أكبر من صفر', 'VALIDATION');
  if (amt > inv.total - inv.paid + 0.01) fail('المبلغ أكبر من المتبقي على الفاتورة', 'VALIDATION');
  const tx = db.transaction(() => {
    db.prepare('INSERT INTO payments (invoice_id,amount,method,reference,paid_at,received_by) VALUES (?,?,?,?,?,?)')
      .run(invoiceId, amt, method || 'cash', reference || null, now(), staffId || null);
    const paid = money(inv.paid + amt);
    const status = paid + 0.01 >= inv.total ? 'paid' : 'partial';
    db.prepare('UPDATE invoices SET paid = ?, status = ? WHERE id = ?').run(paid, status, invoiceId);
    log(staffId, app || 'reception', 'invoice.paid', 'invoice', invoiceId, `${amt} ج.م — ${method || 'cash'}`);
    return billingGet({ id: invoiceId });
  });
  return tx();
}

/* ------------------------------------------------------------------- media */
function mediaList({ patientId }) {
  return dbmod.get().prepare('SELECT id,patient_id,visit_id,kind,title,note,taken_at,file FROM media WHERE patient_id = ? ORDER BY taken_at DESC').all(patientId);
}

function mediaAdd({ patientId, sourcePath, kind, title, note, staffId }) {
  const db = dbmod.get();
  if (!fs.existsSync(sourcePath)) fail('الملف غير موجود', 'NOT_FOUND');
  const ext = path.extname(sourcePath) || '.jpg';
  const name = `p${patientId}-${Date.now()}${ext}`;
  const target = path.join(dbmod.mediaDir(), name);
  fs.copyFileSync(sourcePath, target);
  const info = db.prepare('INSERT INTO media (patient_id,visit_id,kind,title,file,note,taken_at,added_by) VALUES (?,?,?,?,?,?,?,?)')
    .run(patientId, null, kind || 'xray', title || path.basename(sourcePath), target, note || null, now(), staffId || null);
  log(staffId, 'chairside', 'media.added', 'media', info.lastInsertRowid, title || name);
  return mediaList({ patientId });
}

function mediaData({ id }) {
  const db = dbmod.get();
  const row = db.prepare('SELECT file FROM media WHERE id = ?').get(id);
  if (!row || !fs.existsSync(row.file)) return null;
  const buf = fs.readFileSync(row.file);
  const ext = path.extname(row.file).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

/* -------------------------------------------------- assistant notes & prep */
function notesList({ patientId, appointmentId, unseenOnly } = {}) {
  const db = dbmod.get();
  const clauses = [];
  const args = [];
  if (patientId) { clauses.push('n.patient_id = ?'); args.push(patientId); }
  if (appointmentId) { clauses.push('n.appointment_id = ?'); args.push(appointmentId); }
  if (unseenOnly) clauses.push('n.seen_at IS NULL');
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.prepare(`SELECT n.*, s.name_ar AS author_ar, p.name AS patient_name FROM notes n
      LEFT JOIN staff s ON s.id = n.author_id LEFT JOIN patients p ON p.id = n.patient_id
      ${where} ORDER BY CASE n.priority WHEN 'urgent' THEN 0 ELSE 1 END, n.id DESC LIMIT 60`).all(...args);
}

function noteAdd({ patientId, appointmentId, body, priority, staffId, app }) {
  const db = dbmod.get();
  if (!body || !body.trim()) fail('نص الملاحظة مطلوب', 'VALIDATION');
  const info = db.prepare('INSERT INTO notes (patient_id,appointment_id,author_id,body,priority,created_at) VALUES (?,?,?,?,?,?)')
    .run(patientId || null, appointmentId || null, staffId || null, body.trim(), priority || 'normal', now());
  log(staffId, app || 'assistant', 'note.created', 'note', info.lastInsertRowid, body.slice(0, 80));
  return notesList({ patientId, appointmentId });
}

function noteSeen({ ids, staffId }) {
  const db = dbmod.get();
  (ids || []).forEach((id) => db.prepare('UPDATE notes SET seen_at = ? WHERE id = ?').run(now(), id));
  if (staffId) log(staffId, 'chairside', 'note.seen', 'note', ids && ids[0], `${(ids || []).length} ملاحظة`);
  return true;
}

const PREP_ITEMS = [
  { key: 'history', ar: 'مراجعة التاريخ الطبي والحساسية', en: 'Medical history & allergies checked' },
  { key: 'xray', ar: 'تجهيز الأشعة المطلوبة', en: 'Required X-ray ready' },
  { key: 'instruments', ar: 'الأدوات معقمة وجاهزة', en: 'Instruments sterilised' },
  { key: 'anesthesia', ar: 'تخدير موضعي', en: 'Local anesthesia' },
  { key: 'consent', ar: 'توقيع الموافقة', en: 'Consent signed' },
];

function prepGet({ appointmentId }) {
  const db = dbmod.get();
  const rows = db.prepare('SELECT * FROM prep_checks WHERE appointment_id = ?').all(appointmentId);
  return PREP_ITEMS.map((item) => {
    const row = rows.find((r) => r.item_key === item.key);
    return { ...item, done: row ? !!row.done : false, at: row ? row.at : null };
  });
}

function prepToggle({ appointmentId, itemKey, staffId }) {
  const db = dbmod.get();
  const row = db.prepare('SELECT * FROM prep_checks WHERE appointment_id = ? AND item_key = ?').get(appointmentId, itemKey);
  if (row) {
    db.prepare('UPDATE prep_checks SET done = ?, by_id = ?, at = ? WHERE id = ?').run(row.done ? 0 : 1, staffId || null, now(), row.id);
  } else {
    db.prepare('INSERT INTO prep_checks (appointment_id,item_key,done,by_id,at) VALUES (?,?,1,?,?)').run(appointmentId, itemKey, staffId || null, now());
  }
  log(staffId, 'assistant', 'prep.toggle', 'appointment', appointmentId, itemKey);
  return prepGet({ appointmentId });
}

/* ------------------------------------------------------------------- stats */
function statsOverview() {
  const db = dbmod.get();
  const day = today();
  const appts = db.prepare(`SELECT status, COUNT(*) AS c FROM appointments WHERE date(start_at) = date('now','localtime') GROUP BY status`).all();
  const byStatus = {};
  appts.forEach((r) => { byStatus[r.status] = r.c; });
  const total = appts.reduce((s, r) => s + r.c, 0);
  const revenueToday = db.prepare(`SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE date(paid_at) = date('now','localtime')`).get().s;
  const revenueMonth = db.prepare(`SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE substr(paid_at,1,7) = substr(date('now','localtime'),1,7)`).get().s;
  const outstanding = db.prepare(`SELECT COALESCE(SUM(total - paid),0) AS s FROM invoices WHERE status IN ('unpaid','partial')`).get().s;
  const patientsTotal = db.prepare('SELECT COUNT(*) AS c FROM patients').get().c;
  const newThisMonth = db.prepare(`SELECT COUNT(*) AS c FROM patients WHERE substr(created_at,1,7) = substr(date('now','localtime'),1,7)`).get().c;
  const doctors = db.prepare(`SELECT s.id, s.name_ar, s.color,
      (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = s.id AND date(a.start_at) = date('now','localtime')) AS total,
      (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = s.id AND date(a.start_at) = date('now','localtime') AND a.status = 'done') AS done
      FROM staff s WHERE s.role = 'doctor'`).all();
  const week = db.prepare(`SELECT date(paid_at) AS d, COALESCE(SUM(amount),0) AS s FROM payments
      WHERE date(paid_at) >= date('now','localtime','-6 days') GROUP BY d ORDER BY d`).all();
  const openVisits = db.prepare("SELECT COUNT(*) AS c FROM visits WHERE status = 'open'").get().c;
  return {
    day,
    appointments: { total, ...byStatus },
    revenueToday, revenueMonth, outstanding, patientsTotal, newThisMonth, doctors, week, openVisits,
  };
}

function activityRecent({ limit } = {}) {
  return dbmod.get().prepare(`SELECT a.*, s.name_ar AS staff_ar, s.role AS staff_role FROM activity a
      LEFT JOIN staff s ON s.id = a.staff_id ORDER BY a.id DESC LIMIT ?`).all(limit || 20);
}

function reportDay({ date } = {}) {
  const db = dbmod.get();
  const d = date || today();
  const appts = db.prepare(`${APP_SELECT} WHERE date(a.start_at) = ? ORDER BY a.start_at`).all(d);
  const revenue = db.prepare(`SELECT method, COALESCE(SUM(amount),0) AS total FROM payments WHERE date(paid_at) = ? GROUP BY method`).all(d);
  const items = db.prepare(`SELECT ii.description, SUM(ii.qty) AS qty, SUM(ii.qty * ii.price) AS total
      FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id
      WHERE date(i.created_at) = ? GROUP BY ii.description ORDER BY total DESC LIMIT 10`).all(d);
  const totals = {
    appointments: appts.length,
    done: appts.filter((a) => a.status === 'done').length,
    cancelled: appts.filter((a) => a.status === 'cancelled' || a.status === 'no_show').length,
    revenue: revenue.reduce((s, r) => s + r.total, 0),
  };
  return { date: d, appointments: appts, revenue, items, totals };
}

/* ------------------------------------------------------------- dispatcher */
const handlers = {
  'session.login': login,
  'staff.list': staffList,
  'meta.get': meta,
  'chairs.list': chairs,
  'patients.list': patientsList,
  'patients.get': patientGet,
  'patients.create': patientCreate,
  'patients.update': patientUpdate,
  'appointments.range': appointmentsRange,
  'appointments.create': appointmentsCreate,
  'appointments.status': appointmentStatus,
  'appointments.cancel': appointmentCancel,
  'appointments.queue': appointmentsQueue,
  'appointments.upcoming': appointmentsUpcoming,
  'visits.open': visitOpen,
  'visits.get': visitGet,
  'visits.update': visitUpdate,
  'visits.close': visitClose,
  'visits.current': visitCurrent,
  'chart.get': chartGet,
  'chart.set': chartSet,
  'plan.list': planList,
  'plan.add': planAdd,
  'plan.status': planStatus,
  'plan.remove': planRemove,
  'procedures.list': proceduresList,
  'rx.list': rxList,
  'rx.add': rxAdd,
  'rx.remove': rxRemove,
  'billing.list': billingList,
  'billing.get': billingGet,
  'billing.create': billingCreate,
  'billing.pay': billingPay,
  'media.list': mediaList,
  'media.add': mediaAdd,
  'media.data': mediaData,
  'notes.list': notesList,
  'notes.add': noteAdd,
  'notes.seen': noteSeen,
  'prep.get': prepGet,
  'prep.toggle': prepToggle,
  'stats.overview': statsOverview,
  'activity.recent': activityRecent,
  'reports.day': reportDay,
};

function call(method, args) {
  const fn = handlers[method];
  if (!fn) fail(`Unknown method ${method}`, 'NO_METHOD');
  return fn(args || {});
}

module.exports = { call, handlers, PREP_ITEMS, today, now };
