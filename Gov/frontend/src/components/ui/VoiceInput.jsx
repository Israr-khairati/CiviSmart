import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, Square } from 'lucide-react';
import api from '../../config/api';

const MAX_SECONDS = 60;
const FORMATS = [
  ['audio/webm', 'webm'],
  ['audio/ogg', 'ogg'],
  ['audio/mp4', 'm4a'],
];

const supported = () => Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);

/** Record a spoken description and turn it into text. Hidden where the browser cannot record. */
const VoiceInput = ({ onResult, onError }) => {
  const { t } = useTranslation();
  const [state, setState] = useState('idle'); // idle | recording | sending
  const recorderRef = useRef(null);

  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.stream.getTracks().forEach((track) => track.stop());
      }
    },
    []
  );

  if (!supported()) return null;

  const send = async (blob, extension) => {
    setState('sending');
    try {
      const form = new FormData();
      form.append('audio', new File([blob], `voice.${extension}`, { type: blob.type }));
      const { data } = await api.post('/api/complaints/voice-transcribe', form, { timeout: 30000 });
      if (data.transcription) onResult(data);
      else onError(t('voice_empty'));
    } catch (error) {
      onError(error.response?.data?.message || t('voice_failed'));
    } finally {
      setState('idle');
    }
  };

  const start = async () => {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (_error) {
      onError(t('voice_denied'));
      return;
    }
    const [mimeType, extension] = FORMATS.find(([type]) => MediaRecorder.isTypeSupported(type)) || ['', 'webm'];
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    const timer = setTimeout(() => recorder.state === 'recording' && recorder.stop(), MAX_SECONDS * 1000);
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      send(new Blob(chunks, { type: mimeType || 'audio/webm' }), extension);
    };
    recorderRef.current = recorder;
    recorder.start();
    setState('recording');
  };

  return (
    <button
      type="button"
      className={`cs-btn cs-btn-sm ${state === 'recording' ? 'cs-btn-danger' : 'cs-btn-secondary'}`}
      onClick={state === 'recording' ? () => recorderRef.current?.stop() : start}
      disabled={state === 'sending'}
    >
      {state === 'sending' ? <span className="cs-spinner" /> : state === 'recording' ? <Square size={14} /> : <Mic size={14} />}
      <span>{t(state === 'sending' ? 'voice_sending' : state === 'recording' ? 'voice_stop' : 'voice_start')}</span>
    </button>
  );
};

export default VoiceInput;
