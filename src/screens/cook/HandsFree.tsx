import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { speechRecognitionSupported, speechSynthesisSupported } from '../../hooks/useVoice';

export const handsFreeSupported = () => speechSynthesisSupported() || speechRecognitionSupported();

interface Props {
  readAloud: boolean;
  onReadAloud: (on: boolean) => void;
  voiceOn: boolean;
  onVoice: (on: boolean) => void;
  onClose: () => void;
}

/** לבשל כשהידיים בבצק: הטלפון מקריא, ומקשיב למילה "הבא" */
export default function HandsFree({ readAloud, onReadAloud, voiceOn, onVoice, onClose }: Props) {
  return (
    <Sheet title="הידיים עסוקות?" onClose={onClose}>
      {speechSynthesisSupported() && (
        <Switch on={readAloud} onChange={onReadAloud} icon="speaker" title="להקריא לי כל שלב" />
      )}
      {speechRecognitionSupported() && (
        <Switch on={voiceOn} onChange={onVoice} icon="mic" title="לעבור שלב בקול" hint='אומרים "הבא", "הקודם" או "שוב"' />
      )}
    </Sheet>
  );
}

function Switch({ on, onChange, icon, title, hint }: { on: boolean; onChange: (on: boolean) => void; icon: 'speaker' | 'mic'; title: string; hint?: string }) {
  return (
    <button className="hands-switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <Icon name={icon} size={30} />
      <span>
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <em>{on ? 'פועל' : 'כבוי'}</em>
    </button>
  );
}
