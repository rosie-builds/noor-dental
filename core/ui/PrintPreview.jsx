import React, { useEffect, useState } from 'react';
import { useI18n } from './i18n.jsx';
import { Modal, Btn, useToast } from './components.jsx';

/**
 * Shows the exact A4 document that will be saved as PDF. The same HTML string
 * is rendered here and handed to printToPDF, so the preview never lies.
 */
export default function PrintPreview({ template, payload, title, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    window.noor.render(template, payload).then((res) => {
      if (!alive) return;
      if (res.ok) setHtml(res.html); else setError(res.error);
    });
    return () => { alive = false; };
  }, [template, payload]);

  const save = async () => {
    setBusy(true);
    try {
      const res = await window.noor.print(template, payload);
      if (res.ok) {
        toast.ok(`${t('تم حفظ PDF')}: ${res.path.split('/').pop()}`);
        onClose && onClose(res.path);
      } else toast.err(res.error);
    } finally { setBusy(false); }
  };

  return (
    <Modal title={title || t('معاينة الطباعة')} icon="pdf" onClose={onClose} size="wide"
      footer={<>
        <Btn variant="primary" icon="download" onClick={save} disabled={busy || !html} data-testid="save-pdf">{t('حفظ PDF')}</Btn>
        <Btn variant="ghost" onClick={() => window.noor.openFolder('')}>{t('فتح مجلد التصدير')}</Btn>
        <div className="spacer" />
        <Btn variant="ghost" onClick={onClose}>{t('إغلاق')}</Btn>
      </>}>
      {error ? <div className="alert-box danger">{error}</div> : null}
      {html ? (
        <iframe title="print-preview" srcDoc={html} style={{
          width: '100%', height: '62vh', border: '1px solid var(--line)', borderRadius: 10, background: '#fff',
        }} />
      ) : <div className="small muted">{t('جاري التجهيز')}…</div>}
    </Modal>
  );
}
