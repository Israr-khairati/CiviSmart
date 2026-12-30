import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';

/** Photo field that accepts a click, the keyboard or a dropped file, and previews the choice. */
const PhotoDrop = ({ id, file, busy = false, onSelect }) => {
  const { t } = useTranslation();
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <label
      htmlFor={id}
      className={`cs-drop ${over ? 'is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files?.[0]) onSelect(e.dataTransfer.files[0]);
      }}
    >
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.[0]) onSelect(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {preview ? (
        <>
          <img src={preview} alt={file.name} />
          <span className="cs-drop-change">{t('photo_replace')}</span>
        </>
      ) : (
        <>
          {busy ? <span className="cs-spinner" /> : <Camera size={30} strokeWidth={1.6} />}
          <strong>{t('photo_drop')}</strong>
          <small>JPG or PNG up to 5 MB</small>
        </>
      )}
    </label>
  );
};

export default PhotoDrop;
