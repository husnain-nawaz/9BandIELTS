import { useState } from 'react';
import { useDemo } from '../../frontend/src/data/demo';
import BrowserTabPreview from '../plugins/power-seo/BrowserTabPreview';

export default function SiteSettings({ view }) {
  const { site, setSite, log } = useDemo();
  const [form, setForm] = useState(site);
  const [saved, setSaved] = useState(false);

  function update(changes) {
    setSaved(false);
    setForm({ ...form, ...changes });
  }

  function submit(event) {
    event.preventDefault();
    setSite(form);
    log('Updated website settings');
    setSaved(true);
  }

  return <form className="admin-card max-w-2xl space-y-5" onSubmit={submit}>
    {view === 'settings' && <label>Homepage introduction
      <textarea required className="admin-field" rows="4" maxLength={220} value={form.intro}
        onChange={(event) => update({ intro: event.target.value })} />
    </label>}
    {view === 'theme' && <fieldset>
      <legend className="mb-4 font-bold">Website colour</legend>
      <div className="flex flex-wrap gap-3">
        {['Light red', 'Ocean', 'Violet'].map((accent) => <button data-accent={accent} type="button"
          aria-pressed={accent === form.accent} key={accent} className="admin-button" onClick={() => update({ accent })}>
          <span className="size-5 rounded-full bg-theme-primary" /> {accent}
        </button>)}
      </div>
    </fieldset>}
    {view === 'power-seo' && <>
      <label>Website title<input required maxLength="90" className="admin-field" value={form.seoTitle}
        onChange={(event) => update({ seoTitle: event.target.value })} /></label>
      <label>Meta description<textarea required rows="3" maxLength="200" className="admin-field" value={form.description}
        onChange={(event) => update({ description: event.target.value })} /></label>
      <BrowserTabPreview title={form.seoTitle} description={form.description} address={location.origin} />
    </>}
    {view === 'ai-scoring' && <>
      <p>IELTS scoring is offline. This demo saves a review preference only.</p>
      <label>Review preference<select className="admin-field" value={form.aiMode} onChange={(event) => update({ aiMode: event.target.value })}>
        <option>Off</option><option>Writing</option><option>Speaking</option><option>Writing and Speaking</option>
      </select></label>
    </>}
    <button className="admin-primary">Save changes</button>
    {saved && <p role="status">Saved in this browser.</p>}
  </form>;
}
