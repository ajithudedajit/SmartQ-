import { useState } from 'react';
import { readInstitutionSettings, saveInstitutionSettings } from '../lib/institutionSettings';

export default function SettingsView({ userId }) {
  const [settings, setSettings] = useState(() => readInstitutionSettings(userId));
  const [status, setStatus] = useState('');

  function update(field, value) {
    setSettings(previous => ({ ...previous, [field]: value }));
    setStatus('');
  }

  function save(event) {
    event.preventDefault();
    const values = {
      institutionName: settings.institutionName.trim(),
      institutionLocation: settings.institutionLocation.trim(),
    };
    if (!values.institutionName) {
      setStatus('Enter an institution name.');
      return;
    }
    try {
      saveInstitutionSettings(userId, values);
      setSettings(values);
      setStatus('Saved on this browser.');
    } catch {
      setStatus('Browser storage is unavailable. Your settings could not be saved.');
    }
  }

  return (
    <section className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold text-white">Institution settings</h1>
      <p className="text-sm text-zinc-300">These details appear on new question papers.</p>
      <form onSubmit={save} className="sq-card space-y-4 p-5">
        <label className="block text-sm text-zinc-300">
          College or university name
          <input
            value={settings.institutionName}
            onChange={event => update('institutionName', event.target.value)}
            required
            maxLength={150}
            className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2 text-white"
          />
        </label>
        <label className="block text-sm text-zinc-300">
          Location
          <input
            value={settings.institutionLocation}
            onChange={event => update('institutionLocation', event.target.value)}
            maxLength={150}
            className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2 text-white"
          />
        </label>
        <button type="submit" className="sq-btn-red px-4 py-2 text-sm">Save settings</button>
        <p role="status" className="text-sm text-zinc-300">{status}</p>
      </form>
    </section>
  );
}
