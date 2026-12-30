import { useState } from 'react';
import { legacyData, useSite } from '../../frontend/src/data/site';
import { initialRecords, initialSite } from '../../shared/defaults';
import { recordTypes } from '../recordTypes';
import AccountConfirmationDialog from './AccountConfirmationDialog';

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export default function ImportPreview() {
  const { records, site, preferences, saveSite, saveRecord, updatePreferences, busy } = useSite();
  const [confirm, setConfirm] = useState(false);
  const [legacy] = useState(legacyData);
  const additions = [];
  for (const [key, rows] of Object.entries(legacy.records)) {
    if (!Object.hasOwn(recordTypes, key) || !Array.isArray(rows)) continue;
    for (const row of rows) {
      const existing = records[key]?.find((item) => item.id === row.id);
      const original = initialRecords[key]?.find((item) => item.id === row.id);
      if (same(row, original) || (existing && (!original || existing.revision !== 1))) continue;
      additions.push({ key, row: { ...row, revision: existing?.revision } });
    }
  }
  const importSite = site.revision === 1 && legacy.site && !same(legacy.site, initialSite);
  const importPanel = !preferences.revision && !same(preferences, legacy.preferences)
    && (legacy.preferences.darkMode || legacy.preferences.collapsed || legacy.preferences.pins?.length);
  if (!additions.length && !importSite && !importPanel) return null;

  async function run() {
    setConfirm(false);
    for (const { key, row } of additions) {
      if (!await saveRecord(key, row, `Imported · ${row.name}`)) return;
    }
    if (importSite && !await saveSite({ ...legacy.site, revision: site.revision })) return;
    if (importPanel) updatePreferences(legacy.preferences);
  }

  return <div className="admin-card">
    <button className="admin-button" disabled={busy} onClick={() => setConfirm(true)}>Import earlier browser data</button>
    {confirm && <AccountConfirmationDialog title="Import 9BandIELTS data?" confirmLabel="Import"
      description={`Save ${additions.length} records and eligible settings from this browser. Published content will become public.`}
      onCancel={() => setConfirm(false)} onConfirm={run} />}
  </div>;
}
