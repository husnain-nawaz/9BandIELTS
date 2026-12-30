import { Library } from 'lucide-react';
import { skills } from './ielts.js';

export const moduleGroups = [...skills, { id: 'tools', name: 'Study tools', Icon: Library }];

const common = {
  listening: [1, 2, 3, 4].map((part) => ({ id: `listening-${part}`, name: `Part ${part}` })),
  speaking: [
    { id: 'speaking-1', name: 'Part 1 · Questions & answers' },
    { id: 'speaking-2', name: 'Part 2 · Cue cards' },
    { id: 'speaking-3', name: 'Part 3 · Q&A (Cue cards)' },
  ],
  tools: [
    { id: 'vocabulary', name: 'Vocabulary Builder' },
    { id: 'grammar', name: 'Grammar' },
  ],
};

export function modulesFor(group, track) {
  const academic = track === 'Academic';
  if (group === 'reading') {
    return [{ id: academic ? 'reading-academic' : 'reading-general', name: track }];
  }
  if (group === 'writing') {
    return [
      academic ? { id: 'diagram', name: 'Task 1 · Diagram (Academic)' } : { id: 'letter', name: 'Task 1 · Letter (General)' },
      { id: 'essay', name: 'Task 2 · Essay (General / Academic)' },
    ];
  }
  return common[group];
}

export function matchingModules(track, query) {
  const search = query.trim().toLowerCase();
  return moduleGroups.map((group) => ({
    ...group,
    items: modulesFor(group.id, track).filter((item) => `${group.name} ${item.name}`.toLowerCase().includes(search)),
  })).filter((group) => group.items.length);
}
