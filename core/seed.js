'use strict';
/**
 * Demo data for Noor Dental Suite.
 *
 * Runs once on a fresh database so the three programs open with a believable
 * clinic day: a full schedule, patients with history, an odontogram, a
 * treatment plan, prescriptions, invoices, and radiology images on disk.
 */
const fs = require('fs');
const path = require('path');
const db = require('./db');

const pad = (n) => String(n).padStart(2, '0');

function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function shift(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}
function at(dayOffset, hh, mm) {
  return `${ymd(shift(dayOffset))} ${pad(hh)}:${pad(mm)}`;
}

const ASSETS = path.join(__dirname, 'assets', 'xrays');

function seed(conn) {
  const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  const today = ymd(new Date());

  const staff = [
    [1, 'د. سارة منصور', 'Dr. Sara Mansour', 'doctor', 'أخصائي علاج جذور', 'Endodontist', '2222', '#2dd4bf'],
    [2, 'د. عمر الشريف', 'Dr. Omar El-Sherif', 'doctor', 'أخصائي تركيبات', 'Prosthodontist', '3333', '#38bdf8'],
    [3, 'أ. هدى فتحي', 'Hoda Fathy', 'reception', 'استقبال', 'Front desk', '1111', '#f0b429'],
    [4, 'أ. مريم عاطف', 'Mariam Atef', 'assistant', 'مساعدة طبيب', 'Dental assistant', '4444', '#a78bfa'],
  ];
  const insStaff = conn.prepare('INSERT INTO staff (id,name_ar,name_en,role,title_ar,title_en,pin,color) VALUES (?,?,?,?,?,?,?,?)');
  staff.forEach((r) => insStaff.run(...r));

  const insChair = conn.prepare('INSERT INTO chairs (id,name_ar,name_en,kind) VALUES (?,?,?,?)');
  insChair.run(1, 'كرسي ١', 'Chair 1', 'chair');
  insChair.run(2, 'كرسي ٢', 'Chair 2', 'chair');
  insChair.run(3, 'غرفة الأشعة', 'X-ray room', 'imaging');

  const procs = [
    ['EXAM', 'فحص وتشخيص', 'Consultation & diagnosis', 'exam', 150],
    ['XRAY', 'أشعة سينسور', 'Periapical X-ray', 'imaging', 120],
    ['PANO', 'أشعة بانوراما', 'Panoramic X-ray', 'imaging', 350],
    ['SCAL', 'تنظيف وتلميع', 'Scaling & polishing', 'preventive', 900],
    ['FIL1', 'حشو كومبوزيت سطح واحد', 'Composite filling (1 surface)', 'restorative', 700],
    ['FIL2', 'حشو كومبوزيت سطحين', 'Composite filling (2 surfaces)', 'restorative', 950],
    ['RCT-A', 'علاج عصب أمامي', 'Root canal (anterior)', 'endodontics', 2500],
    ['RCT-M', 'علاج عصب خلفي', 'Root canal (molar)', 'endodontics', 3800],
    ['CRN', 'تلبيسة زيركون', 'Zirconia crown', 'prosthetics', 4200],
    ['EXT', 'خلع بسيط', 'Simple extraction', 'surgery', 600],
    ['EXT-S', 'خلع جراحي', 'Surgical extraction', 'surgery', 1500],
    ['IMPL', 'زراعة سن', 'Dental implant', 'surgery', 18000],
    ['WHIT', 'جلسة تبييض', 'Whitening session', 'cosmetic', 1800],
    ['ORTH', 'تقويم — قسط شهري', 'Orthodontics — monthly', 'ortho', 2500],
    ['PED', 'حشو أطفال', 'Pediatric filling', 'pediatric', 500],
    ['PERIO', 'علاج لثة', 'Periodontal treatment', 'periodontics', 1200],
  ];
  const insProc = conn.prepare('INSERT INTO procedures (code,name_ar,name_en,category,price) VALUES (?,?,?,?,?)');
  procs.forEach((p) => insProc.run(...p));

  const patients = [
    ['ND-1001', 'أحمد سيد عبد الله', '0100 234 8811', 'male', 1988, 'شبرا الخيمة — شارع ٢٣ يوليو', '28805120103456', 'O+', 'بنسلين', 'ضغط مرتفع', 'حساسية من البنسلين — تنبيه قبل أي روشتة', 'مصر للتأمين', 'MED-4471', 40],
    ['ND-1002', 'منى إبراهيم حسن', '0111 907 4422', 'female', 1994, 'المرج — عمارات المستقبل', '29411230104512', 'A+', null, null, null, null, null, 0],
    ['ND-1003', 'يوسف كمال الدين', '0122 455 7788', 'male', 2001, 'مدينة نصر — عباس العقاد', '30105170102345', 'B+', null, null, 'بيخاف من الإبرة', null, null, 0],
    ['ND-1004', 'سلمى محمود فؤاد', '0109 331 6600', 'female', 1979, 'المعادي — دجلة', '27908120105678', 'AB+', 'سلفا', 'سكري نوع ٢', 'سكر صايم ١٤٠ آخر تحليل', 'ميتلايف', 'ML-8890', 25],
    ['ND-1005', 'عمر خالد شعبان', '0114 220 9911', 'male', 2012, 'شبرا — شارع الترعة', null, 'O+', null, null, 'طفل — يحتاج مرافقة', null, null, 0],
    ['ND-1006', 'هالة مصطفى كامل', '0128 664 3322', 'female', 1966, 'الزمالك — شارع البرازيل', '26603200101122', 'A-', null, 'هشاشة عظام', null, 'مصر للتأمين', 'MED-1120', 40],
    ['ND-1007', 'طارق عبد الرحمن', '0100 771 5544', 'male', 1990, 'الهرم — فيصل', '29006150107788', 'O-', null, null, null, null, null, 0],
    ['ND-1008', 'نورهان عادل سالم', '0115 889 2233', 'female', 1997, 'مدينتي — مجموعة ٤', '29707120109911', 'B-', null, null, null, null, null, 0],
    ['ND-1009', 'محمود صلاح الدين', '0106 445 1188', 'male', 1983, 'عين شمس — شارع أحمد عصمت', '28302100103344', 'A+', 'أسبرين', null, null, null, null, 0],
    ['ND-1010', 'فاطمة الزهراء محمد', '0127 990 6611', 'female', 2005, 'شبين القناطر — وسط البلد', '30506200105566', 'O+', null, null, null, null, null, 0],
    ['ND-1011', 'كريم حمدي فوزي', '0111 234 9900', 'male', 1992, 'العبور — الحي الأول', '29204120108899', 'AB-', null, null, 'تأمين الشركة', 'أليانز', 'AL-3391', 50],
    ['ND-1012', 'ليلى سمير جرجس', '0100 555 7712', 'female', 1985, 'مصر الجديدة — الميرغني', '28505080101234', 'A+', null, null, null, null, null, 0],
  ];
  const insPat = conn.prepare(`INSERT INTO patients
    (code,name,phone,gender,birth_year,address,national_id,blood_type,allergies,chronic,notes,insurance_provider,insurance_policy,insurance_pct,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  patients.forEach((p, i) => insPat.run(...p, at(-(30 + i * 9), 10, 15)));

  // ---- today's schedule -------------------------------------------------
  const apps = [
    // patient, doctor, chair, start hh, mm, dur, kind, reason, status
    [2, 1, 1, 9, 0, 30, 'exam', 'متابعة حشو', 'done'],
    [5, 2, 2, 9, 15, 30, 'pediatric', 'حشو ضرس لبني', 'done'],
    [6, 1, 1, 9, 45, 60, 'rct', 'علاج عصب — ضرس ٣٦', 'done'],
    [9, 2, 2, 10, 0, 30, 'followup', 'متابعة تلبيسة', 'done'],
    [3, 1, 1, 11, 0, 45, 'rct', 'علاج عصب — ضرس ٤٦', 'in_chair'],
    [4, 2, 2, 11, 30, 45, 'exam', 'ألم في الفك الأيسر', 'waiting'],
    [11, 1, 1, 12, 15, 60, 'surgery', 'خلع جراحي — ضرس عقل', 'waiting'],
    [7, 2, 2, 13, 0, 30, 'exam', 'فحص دوري', 'booked'],
    [8, 1, 1, 13, 30, 45, 'filling', 'حشو كومبوزيت', 'booked'],
    [1, 1, 1, 14, 30, 60, 'rct', 'استكمال علاج عصب', 'booked'],
    [12, 2, 2, 15, 0, 30, 'cleaning', 'تنظيف وتلميع', 'booked'],
    [10, 2, 2, 16, 0, 30, 'ortho', 'متابعة تقويم', 'booked'],
  ];
  const insApp = conn.prepare(`INSERT INTO appointments
    (patient_id,doctor_id,chair_id,start_at,end_at,kind,reason,status,arrived_at,created_at,created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  apps.forEach(([p, d, c, hh, mm, dur, kind, reason, status]) => {
    const s = at(0, hh, mm);
    const end = new Date(shift(0));
    end.setHours(hh, mm + dur, 0, 0);
    const arrived = ['waiting', 'in_chair', 'done'].includes(status) ? at(0, hh, Math.max(0, mm - 12)) : null;
    insApp.run(p, d, c, s, `${ymd(end)} ${pad(end.getHours())}:${pad(end.getMinutes())}`, kind, reason, status, arrived, at(-2, 17, 40), 3);
  });

  // tomorrow + next days (for the reminder screen)
  const upcoming = [
    [3, 1, 1, 9, 30, 45, 'filling', 'حشو كومبوزيت', 1],
    [7, 2, 2, 10, 30, 30, 'exam', 'فحص وتشخيص', 1],
    [4, 2, 2, 11, 15, 45, 'followup', 'متابعة علاج لثة', 1],
    [8, 1, 1, 12, 30, 60, 'rct', 'علاج عصب', 1],
    [10, 2, 2, 14, 0, 30, 'ortho', 'شد تقويم', 1],
    [12, 1, 1, 15, 30, 30, 'cleaning', 'تنظيف', 2],
    [1, 1, 1, 10, 0, 60, 'rct', 'استكمال علاج عصب', 2],
    [6, 2, 2, 11, 30, 30, 'followup', 'متابعة', 3],
    [9, 1, 1, 13, 0, 30, 'exam', 'فحص', 3],
  ];
  upcoming.forEach(([p, d, c, hh, mm, dur, kind, reason, day]) => {
    const end = new Date(shift(day));
    end.setHours(hh, mm + dur, 0, 0);
    insApp.run(p, d, c, at(day, hh, mm), `${ymd(end)} ${pad(end.getHours())}:${pad(end.getMinutes())}`, kind, reason, 'booked', null, at(-1, 18, 10), 3);
  });

  // ---- history ----------------------------------------------------------
  const insVisit = conn.prepare(`INSERT INTO visits
    (patient_id,doctor_id,appointment_id,started_at,ended_at,chief_complaint,examination,diagnosis,notes,status)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  insVisit.run(2, 1, 1, at(0, 9, 0), at(0, 9, 32), 'حشو قديم واقع', 'الحشو في ٢٦ مكسور جزئيًا', 'حشو مكسور يحتاج استبدال', 'تم الاستبدال كومبوزيت', 'closed');
  insVisit.run(5, 2, 2, at(0, 9, 15), at(0, 9, 44), 'ألم في الضرس اللبني', 'تسوس عميق في ٨٥', 'تسوس لبني', 'حشو أطفال + فلورايد', 'closed');
  insVisit.run(6, 1, 3, at(0, 9, 45), at(0, 10, 50), 'ألم مستمر في الفك السفلي الأيمن', 'تسوس عميق ٣٦ مع التهاب لب', 'التهاب لب لا رجعي — ٣٦', 'علاج عصب جلسة أولى + حشو مؤقت', 'closed');
  insVisit.run(3, 1, 5, at(0, 11, 0), null, 'ألم شديد في الضرس السفلي الأيسر', 'تسوس نافذ ٤٦، حساسية للبرد', 'التهاب لب — ٤٦ يحتاج علاج عصب', null, 'open');

  // previous visits for history depth
  insVisit.run(1, 1, null, at(-21, 11, 0), at(-21, 12, 5), 'ألم في الفك العلوي الأيمن', 'تسوس عميق ١٦', 'التهاب لب — ١٦', 'علاج عصب جلسة أولى', 'closed');
  insVisit.run(1, 1, null, at(-7, 12, 0), at(-7, 13, 10), 'استكمال علاج العصب', 'قنوات نظيفة', 'استكمال حشو القنوات', 'تم حشو القنوات + حشو مؤقت', 'closed');
  insVisit.run(4, 2, null, at(-14, 10, 30), at(-14, 11, 20), 'نزيف في اللثة', 'التهاب لثة معمم مع جيوب ٤ مم', 'التهاب لثة متوسط', 'تنظيف عميق + غسول كلورهيكسيدين', 'closed');
  insVisit.run(9, 2, null, at(-30, 9, 30), at(-30, 10, 20), 'تلبيسة قديمة مخلخلة', 'تلبيسة ٢٥ غير محكمة', 'تلبيسة تحتاج استبدال', 'تم تركيب زيركون ٢٥', 'closed');

  // ---- odontogram -------------------------------------------------------
  const insTooth = conn.prepare('INSERT INTO tooth_chart (patient_id,tooth,surface,condition,note,updated_at,updated_by) VALUES (?,?,?,?,?,?,?)');
  const chart = [
    [1, 16, 'whole', 'rct', 'علاج عصب مكتمل — يحتاج تلبيسة', 1],
    [1, 16, 'O', 'filled', 'حشو مؤقت', 1],
    [1, 26, 'whole', 'filled', 'حشو كومبوزيت قديم', 1],
    [1, 36, 'O', 'caries', 'تسوس نشط', 1],
    [1, 46, 'whole', 'missing', 'مخلوع من ٣ سنين', 1],
    [1, 11, 'M', 'caries', 'تسوس سطحي', 1],
    [3, 46, 'whole', 'rct', 'قيد العلاج', 1],
    [3, 46, 'O', 'caries', 'تسوس نافذ', 1],
    [3, 47, 'whole', 'filled', 'حشو أملغم', 1],
    [4, 36, 'whole', 'crown', 'تلبيسة زيركون', 2],
    [4, 37, 'B', 'caries', 'تسوس عنقي', 2],
    [4, 47, 'whole', 'missing', 'مخلوع', 2],
    [6, 36, 'whole', 'rct', 'علاج عصب جلسة أولى', 1],
    [6, 36, 'O', 'filled', 'حشو مؤقت', 1],
    [6, 24, 'whole', 'crown', 'تلبيسة بورسلين', 1],
    [9, 25, 'whole', 'crown', 'زيركون جديد', 2],
    [11, 38, 'whole', 'extract', 'ضرس عقل مدفون — خلع جراحي', 1],
    [11, 48, 'whole', 'healthy', null, 1],
  ];
  chart.forEach(([p, t, s, c, n, by]) => insTooth.run(p, t, s, c, n, at(0, 11, 20), by));

  // ---- treatment plan ---------------------------------------------------
  const insPlan = conn.prepare('INSERT INTO plan_items (patient_id,visit_id,procedure_id,tooth,description,price,qty,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insPlan.run(3, 4, 8, 46, 'علاج عصب خلفي — ٤٦ (جلسة ١ من ٢)', 3800, 1, 'in_progress', at(0, 11, 10));
  insPlan.run(3, 4, 5, 46, 'حشو كومبوزيت بعد العصب', 700, 1, 'planned', at(0, 11, 12));
  insPlan.run(3, 4, 9, 46, 'تلبيسة زيركون — ٤٦', 4200, 1, 'planned', at(0, 11, 13));
  insPlan.run(1, null, 9, 16, 'تلبيسة زيركون — ١٦', 4200, 1, 'planned', at(-7, 13, 0));
  insPlan.run(1, null, 5, 36, 'حشو كومبوزيت — ٣٦', 700, 1, 'planned', at(-7, 13, 5));
  insPlan.run(4, null, 16, null, 'علاج لثة — جلسة ٢', 1200, 1, 'planned', at(-14, 11, 30));
  insPlan.run(11, null, 11, 38, 'خلع جراحي — ٣٨', 1500, 1, 'planned', at(-1, 16, 0));

  // ---- prescriptions ----------------------------------------------------
  const insRx = conn.prepare('INSERT INTO prescriptions (patient_id,visit_id,doctor_id,drug,dose,freq,duration,instructions,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insRx.run(3, 4, 1, 'أوجمنتين ١ جم', 'قرص', 'كل ١٢ ساعة', '٥ أيام', 'بعد الأكل — مع بروبيوتيك', at(0, 11, 20));
  insRx.run(3, 4, 1, 'بروفين ٤٠٠ مجم', 'قرص', 'عند اللزوم', '٣ أيام', 'لا يزيد عن ٣ أقراص يوميًا', at(0, 11, 21));
  insRx.run(3, 4, 1, 'غسول كلورهيكسيدين ٠.١٢٪', 'مضمضة', 'مرتين يوميًا', '٧ أيام', 'لا يتم بلعه', at(0, 11, 22));
  insRx.run(6, 3, 1, 'أوجمنتين ١ جم', 'قرص', 'كل ١٢ ساعة', '٥ أيام', 'بعد الأكل', at(0, 10, 45));
  insRx.run(1, 6, 1, 'فلاجيل ٥٠٠ مجم', 'قرص', 'كل ٨ ساعات', '٥ أيام', 'بدون كحول', at(-21, 12, 0));

  // ---- invoices ---------------------------------------------------------
  const insInv = conn.prepare('INSERT INTO invoices (number,patient_id,visit_id,subtotal,discount,insurance_covered,total,paid,status,note,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const insItem = conn.prepare('INSERT INTO invoice_items (invoice_id,description,qty,price) VALUES (?,?,?,?)');
  const insPay = conn.prepare('INSERT INTO payments (invoice_id,amount,method,reference,paid_at,received_by) VALUES (?,?,?,?,?,?)');

  function invoice(number, patientId, visitId, items, opts = {}) {
    const subtotal = items.reduce((s, it) => s + it[1] * it[2], 0);
    const discount = opts.discount || 0;
    const insPct = opts.insurancePct || 0;
    const insurance = Math.round(((subtotal - discount) * insPct) / 100);
    const total = subtotal - discount - insurance;
    const paid = opts.paid === undefined ? total : opts.paid;
    const status = paid <= 0 ? 'unpaid' : paid + 0.001 >= total ? 'paid' : 'partial';
    const info = insInv.run(number, patientId, visitId, subtotal, discount, insurance, total, paid, status, opts.note || null, opts.at || at(0, 10, 0), 3);
    const id = info.lastInsertRowid;
    items.forEach(([d, q, p]) => insItem.run(id, d, q, p));
    if (paid > 0) insPay.run(id, paid, opts.method || 'cash', null, opts.at || at(0, 10, 5), 3);
    return id;
  }

  invoice('INV-2412-001', 2, 1, [['فحص وتشخيص', 1, 150], ['حشو كومبوزيت سطحين', 1, 950]], { paid: 1100, at: at(0, 9, 35) });
  invoice('INV-2412-002', 5, 2, [['فحص وتشخيص', 1, 150], ['حشو أطفال', 1, 500], ['أشعة سينسور', 1, 120]], { paid: 770, at: at(0, 9, 45) });
  invoice('INV-2412-003', 6, 3, [['فحص وتشخيص', 1, 150], ['علاج عصب خلفي', 1, 3800], ['أشعة سينسور', 1, 120]], { discount: 200, insurancePct: 40, paid: 2172, method: 'insurance', at: at(0, 10, 55) });
  invoice('INV-2412-004', 9, 4, [['فحص وتشخيص', 1, 150]], { paid: 150, at: at(0, 10, 20) });
  invoice('INV-2412-005', 3, 4, [['فحص وتشخيص', 1, 150], ['أشعة سينسور', 1, 120], ['علاج عصب خلفي — جلسة ١', 1, 1900]], { paid: 1000, at: at(0, 11, 30), note: 'متبقي ١١٧٠ يُحصل بعد الجلسة الثانية' });
  invoice('INV-2412-006', 1, 7, [['علاج عصب أمامي — جلسة ٢', 1, 1250], ['حشو كومبوزيت سطح واحد', 1, 700]], { insurancePct: 40, paid: 1170, method: 'insurance', at: at(-7, 13, 15) });
  invoice('INV-2412-007', 4, 8, [['علاج لثة', 1, 1200]], { paid: 0, at: at(-14, 11, 25), note: 'بانتظار موافقة التأمين' });
  invoice('INV-2412-008', 11, null, [['أشعة بانوراما', 1, 350]], { paid: 350, at: at(-1, 16, 20) });

  // past week of collections (so the 7-day chart has real history)
  const weekPlan = [
    [-6, 1, [['فحص وتشخيص', 1, 150], ['تنظيف وتلميع', 1, 900]], 'cash'],
    [-5, 5, [['حشو أطفال', 1, 500], ['فحص وتشخيص', 1, 150]], 'cash'],
    [-4, 8, [['علاج عصب خلفي', 1, 3800]], 'card'],
    [-3, 2, [['حشو كومبوزيت سطحين', 1, 950], ['أشعة سينسور', 1, 120]], 'wallet'],
    [-2, 11, [['خلع جراحي', 1, 1500]], 'cash'],
    [-1, 7, [['فحص وتشخيص', 1, 150], ['تلبيسة زيركون', 1, 4200]], 'card'],
  ];
  weekPlan.forEach(([day, patient, items, method], i) => {
    invoice(`INV-2412-1${String(10 + i)}`, patient, null, items, { paid: items.reduce((s2, it) => s2 + it[1] * it[2], 0), method, at: at(day, 12, 10) });
  });

  // ---- assistant notes + prep ------------------------------------------
  const insNote = conn.prepare('INSERT INTO notes (patient_id,appointment_id,author_id,body,priority,seen_at,created_at) VALUES (?,?,?,?,?,?,?)');
  insNote.run(3, 5, 4, 'المريض خايف من الإبرة — محتاج تخدير سطحي الأول وشرح قبل البدء.', 'urgent', at(0, 11, 6), at(0, 11, 5));
  insNote.run(4, 6, 4, 'ضغط الدم ١٥٠/٩٥ النهاردة — بلّغت الدكتور يوسف، وطلب تأجيل أي خلع.', 'urgent', null, at(0, 11, 22));
  insNote.run(4, 6, 4, 'عاملة تحليل سكر صايم النهاردة والنتيجة ١٤٢.', 'normal', null, at(0, 11, 25));
  insNote.run(11, 7, 4, 'محتاج بانوراما جديدة قبل الخلع — طلبت من الاستقبال تحويله لغرفة الأشعة.', 'normal', null, at(0, 11, 40));
  insNote.run(3, 5, 4, 'تم تجهيز الكرسي ١ والأدوات المعقمة.', 'normal', at(0, 10, 58), at(0, 10, 57));

  const insPrep = conn.prepare('INSERT INTO prep_checks (appointment_id,item_key,done,by_id,at) VALUES (?,?,?,?,?)');
  [['history', 1], ['xray', 1], ['instruments', 1], ['anesthesia', 1], ['consent', 0]].forEach(([k, done]) => insPrep.run(5, k, done, 4, at(0, 10, 55)));
  [['history', 1], ['xray', 0], ['instruments', 1], ['anesthesia', 0], ['consent', 0]].forEach(([k, done]) => insPrep.run(6, k, done, 4, at(0, 11, 20)));
  [['history', 1], ['xray', 0], ['instruments', 0], ['anesthesia', 0], ['consent', 0]].forEach(([k, done]) => insPrep.run(7, k, done, 4, at(0, 11, 40)));

  // ---- media (radiology images on disk) --------------------------------
  const insMedia = conn.prepare('INSERT INTO media (patient_id,visit_id,kind,title,file,note,taken_at,added_by) VALUES (?,?,?,?,?,?,?,?)');
  const mediaCopy = (src, name) => {
    const from = path.join(ASSETS, src);
    const to = path.join(db.mediaDir(), name);
    if (fs.existsSync(from)) fs.copyFileSync(from, to);
    return to;
  };
  insMedia.run(1, 6, 'xray', 'بانوراما — ١١ / ٢٠٢٦', mediaCopy('panoramic-01.jpg', 'p1001-panorama.jpg'), 'تكبير واضح في الضرس ١٦', at(-21, 11, 20), 1);
  insMedia.run(1, 6, 'xray', 'سينسور ١٦ — قبل العلاج', mediaCopy('periapical-26.jpg', 'p1001-periapical-16.jpg'), 'تسوس عميق قريب من اللب', at(-21, 11, 25), 1);
  insMedia.run(1, 7, 'xray', 'بايت وينج يمين — بعد الحشو', mediaCopy('bitewing-right.jpg', 'p1001-bitewing.jpg'), null, at(-7, 12, 40), 1);
  insMedia.run(3, 4, 'xray', 'سينسور ٤٦ — النهاردة', mediaCopy('periapical-26.jpg', 'p1003-periapical-46.jpg'), 'تسوس نافذ إلى اللب', at(0, 11, 15), 1);
  insMedia.run(3, null, 'photo', 'صورة داخل الفم — اللثة', mediaCopy('intraoral-11.jpg', 'p1003-intraoral.jpg'), 'التهاب لثة بسيط في الفك العلوي', at(-40, 10, 0), 1);
  insMedia.run(4, 8, 'xray', 'CBCT — قطاع ٣٦', mediaCopy('cbct-36.jpg', 'p1004-cbct.jpg'), 'تقييم العظم قبل الزراعة', at(-14, 10, 40), 2);
  insMedia.run(6, 3, 'xray', 'بانوراما — ١١ / ٢٠٢٦', mediaCopy('panoramic-01.jpg', 'p1006-panorama.jpg'), null, at(0, 9, 50), 1);
  insMedia.run(11, null, 'xray', 'بانوراما — تقييم ٣٨', mediaCopy('panoramic-01.jpg', 'p1011-panorama.jpg'), 'ضرس عقل مدفون أفقي', at(-1, 16, 15), 2);

  // ---- activity feed ----------------------------------------------------
  const insAct = conn.prepare('INSERT INTO activity (at,staff_id,app,action,entity,entity_id,detail) VALUES (?,?,?,?,?,?,?)');
  insAct.run(at(0, 9, 32), 1, 'chairside', 'visit.closed', 'visit', 1, 'أنهى زيارة منى إبراهيم — حشو ٢٦');
  insAct.run(at(0, 10, 55), 3, 'reception', 'invoice.paid', 'invoice', 3, 'تحصيل ٢١٧٢ ج.م من هالة مصطفى (تأمين)');
  insAct.run(at(0, 11, 5), 4, 'assistant', 'note.created', 'note', 1, 'ملاحظة عاجلة للدكتور عن يوسف كمال');
  insAct.run(at(0, 11, 20), 1, 'chairside', 'chart.updated', 'patient', 3, 'حدّث خريطة الأسنان — ٤٦');
  insAct.run(at(0, 11, 30), 3, 'reception', 'invoice.created', 'invoice', 5, 'فاتورة جديدة ليوسف كمال — ١٠٠٠ ج.م مدفوع');

  conn.prepare("INSERT INTO meta (key,value) VALUES ('clinic_name','عيادة نور دنتال')").run();
  conn.prepare("INSERT INTO meta (key,value) VALUES ('clinic_phone','0100 000 1234')").run();
  conn.prepare("INSERT INTO meta (key,value) VALUES ('clinic_address','١٢ شارع الجلاء — وسط البلد، القاهرة')").run();
  conn.prepare("INSERT INTO meta (key,value) VALUES ('clinic_day','%s')".replace('%s', today)).run();
}

module.exports = { seed };
