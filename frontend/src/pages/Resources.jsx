import { lazy, Suspense, useState } from 'react';
import { published, useDemo } from '../data/demo';
import { ModuleLinks } from './Modules';

const PublishedBlocks = lazy(() => import('../../../ApexPanel/plugins/puck/PublishedBlocks'));

export function Resources() {
  const { records } = useDemo();
  return <section className="wrap inner-page">
    <h1 className="mb-6">Study tools</h1>
    <ModuleLinks skill="tools" />
    {[
      ['blog', 'Study tips'], ['pages', 'Guides'], ['dashboard-content', 'Strategy videos'],
      ['mock-tests', 'Mock tests'], ['jobs', 'Careers'],
    ].map(([key, title]) => {
      const items = published(records, key);
      if (!items.length) return null;
      return <section key={key} className="panel-list mt-10">
        <h2>{title}</h2>
        {items.map((row) => <article key={row.id} className="work-card">
          <h3 className="wrap-anywhere">{row.name}</h3>
          <p className="whitespace-pre-wrap">{row.body}</p>
          {row.blocks && <Suspense fallback="Loading content…"><PublishedBlocks data={row.blocks} /></Suspense>}
          {row.link?.startsWith('https://') && <a href={row.link} className="inline-link" target="_blank" rel="noreferrer">Watch video</a>}
        </article>)}
      </section>;
    })}
  </section>;
}

export function Support() {
  const { saveRecord } = useDemo();
  const [saved, setSaved] = useState(false);
  function submit(event) {
    event.preventDefault();
    const { inbox, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
    saveRecord(inbox, { ...fields, id: crypto.randomUUID(), status: 'Open' }, `New message · ${fields.name}`);
    event.currentTarget.reset();
    setSaved(true);
  }
  return <section className="wrap inner-page">
    <h1 className="mb-6">Contact 9BandIELTS</h1>
    <form className="work-card max-w-xl" onSubmit={submit} onChange={() => setSaved(false)}>
      <p>This demo saves messages in the ApexPanel inbox on this browser.</p>
      <label>Topic<select className="field" name="inbox"><option value="support">Study support</option><option value="contact-us">General enquiry</option></select></label>
      <label>Subject<input className="field" name="name" required maxLength="100" /></label>
      <label>Email<input className="field" type="email" name="email" placeholder="learner@example.com" required /></label>
      <label>Message<textarea className="field" name="body" required maxLength="2500" rows="4" /></label>
      <button className="primary">Save demo message</button>
      {saved && <p role="status">Message saved in ApexPanel.</p>}
    </form>
  </section>;
}
