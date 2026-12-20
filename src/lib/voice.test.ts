import { describe, expect, it } from 'vitest';
import { parseVoiceCommand } from './voice';

describe('parseVoiceCommand', () => {
  it('understands natural Hebrew commands', () => {
    expect(parseVoiceCommand('הבא')).toBe('next');
    expect(parseVoiceCommand('יאללה קדימה')).toBe('next');
    expect(parseVoiceCommand('חזור אחורה')).toBe('prev');
    expect(parseVoiceCommand('תקריאי שוב')).toBe('repeat');
    expect(parseVoiceCommand('תפעיל טיימר')).toBe('timer');
    expect(parseVoiceCommand('עצור את הצלצול')).toBe('stop');
    expect(parseVoiceCommand('מה המצרכים')).toBe('ingredients');
    expect(parseVoiceCommand('בוקר טוב')).toBeNull();
  });
});
