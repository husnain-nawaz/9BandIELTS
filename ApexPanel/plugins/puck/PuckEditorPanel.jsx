import { useState } from 'react';
import { Puck } from '@puckeditor/core';
import '@puckeditor/core/no-external.css';
import { activeRecords, useDemo } from '../../../frontend/src/data/demo';
import { config } from './blocks';

export default function PuckEditorPanel({ onSelectView }) {
  const { records, saveRecord } = useDemo();
  const [selected, setSelected] = useState('');
  const [saved, setSaved] = useState(false);
  const options = ['pages', 'blog'].flatMap((key) => activeRecords(records, key).map((page) => ({ key, page })));
  const { key, page } = options.find((item) => item.page.id === selected) || options[0] || {};
  if (!page) return <button className="admin-primary" onClick={() => onSelectView('pages')}>Create a page</button>;
  return <div className="space-y-4">
    <label>Choose a page or post
      <select className="admin-field" value={page.id} onChange={(event) => { setSelected(event.target.value); setSaved(false); }}>
        {options.map((item) => <option key={item.page.id} value={item.page.id}>{item.page.name}</option>)}
      </select>
    </label>
    {saved && <p role="status">Published in Resources on this browser.</p>}
    <div className="overflow-auto rounded-xl bg-white text-slate-900">
      <Puck key={page.id} config={config}
        data={{ ...page.blocks, content: page.blocks?.content || [], root: { props: { title: page.name } } }}
        headerTitle={page.name} iframe={{ enabled: false }} onChange={() => setSaved(false)}
        onPublish={(blocks) => {
          const name = blocks.root.props.title?.trim() || page.name;
          saveRecord(key, { ...page, name, blocks, status: 'Published' }, `Published · ${name}`);
          setSaved(true);
        }} />
    </div>
  </div>;
}
