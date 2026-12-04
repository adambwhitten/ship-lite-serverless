import { useEffect, useState } from 'react';
import { TextField } from '../../primitives/TextField';
import { getProjectPersonName, setProjectPersonName } from '../../../lib/projectKit';
import { useOptionalToast } from '../../../contexts/ToastContext';

/** "Your name on projects": loads itself and saves when the field loses focus. */
export function PersonNameField() {
  const [name, setName] = useState('');
  const [saved, setSaved] = useState('');
  const { showToast } = useOptionalToast();

  useEffect(() => {
    void getProjectPersonName().then((value) => {
      setName(value);
      setSaved(value);
    });
  }, []);

  const save = () => {
    const next = name.trim();
    if (next === saved) return;
    setProjectPersonName(next)
      .then(() => setSaved(next))
      .catch((err: unknown) => showToast(`Couldn't save your name: ${String(err)}`, 'error'));
  };

  return (
    <TextField
      className="settings-person-name"
      value={name}
      placeholder="Your first name"
      aria-label="Your name on projects"
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
