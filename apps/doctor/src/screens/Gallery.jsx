import React, { useState } from 'react';
import { useI18n } from '@core/ui/i18n.jsx';
import { Btn, Modal, Icon, useApi, useToast, Empty } from '@core/ui/components.jsx';

export function MediaTile({ id, title, onOpen }) {
  const { data } = useApi('media.data', { id }, [id]);
  return (
    <div className="img-tile" style={{ height: 132 }} onClick={() => onOpen && onOpen(id, title)} data-testid={`media-${id}`}>
      {data ? <img src={data} alt={title} /> : <div className="center" style={{ height: '100%' }}><Icon name="image" /></div>}
      <div className="cap">{title}</div>
    </div>
  );
}

export function Lightbox({ id, title, onClose }) {
  const { data } = useApi('media.data', { id }, [id]);
  return (
    <Modal title={title} icon="image" onClose={onClose} size="wide">
      {data ? <img src={data} alt={title} style={{ width: '100%', borderRadius: 10, background: '#000' }} /> : null}
    </Modal>
  );
}

export default function Gallery({ user, sel, compact }) {
  const { t } = useI18n();
  const toast = useToast();
  const { data: rows, reload } = useApi('media.list', { patientId: sel ? sel.patientId : null }, [sel && sel.patientId]);
  const [open, setOpen] = useState(null);

  if (!sel) return null;

  const add = async () => {
    const file = await window.noor.pickImage();
    if (!file) return;
    try {
      await window.noor.call('media.add', {
        patientId: sel.patientId, sourcePath: file, kind: 'xray',
        title: file.split('/').pop(), staffId: user.id,
      });
      toast.ok(t('تمت إضافة الصورة'));
      reload();
    } catch (e) { toast.err(e.message); }
  };

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="row">
        <div className="small muted">{t('أشعة وصور المريض')} ({(rows || []).length})</div>
        <div className="spacer" />
        <Btn size="sm" variant="ghost" icon="plus" onClick={add} data-testid="add-xray">{t('إضافة صورة')}</Btn>
      </div>
      <div className="grid" style={{ gridTemplateColumns: compact ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)', gap: 12 }} data-testid="gallery">
        {(rows || []).map((m) => (
          <MediaTile key={m.id} id={m.id} title={m.title} onOpen={(id, title) => setOpen({ id, title })} />
        ))}
      </div>
      {!(rows || []).length ? <Empty text={t('لا توجد صور')} icon="image" /> : null}
      {open ? <Lightbox id={open.id} title={open.title} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
