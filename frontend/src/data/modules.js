import { Library } from 'lucide-react';
import { skills, tracks } from './ielts.js';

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

export function findModule(moduleId) {
  for (const group of moduleGroups) {
    const available = tracks.filter((track) => modulesFor(group.id, track).some(({ id }) => id === moduleId));
    if (available.length) {
      const item = modulesFor(group.id, available[0]).find(({ id }) => id === moduleId);
      return { ...item, group: group.id, skill: group.name, tracks: available };
    }
  }
  return null;
}

export function questionTrack(question, module = findModule(question.module)) {
  if (module?.tracks.length === 1) return module.tracks[0];
  return question.track || 'Both';
}

export function isForTrack(question, track) {
  const audience = questionTrack(question);
  return audience === 'Both' || audience === track;
}

export const questionModules = [...new Set(tracks.flatMap((track) =>
  moduleGroups.flatMap(({ id }) => modulesFor(id, track).map((module) => module.id))))].map(findModule);

export function moduleTracks(module) {
  return module.tracks.length === 1 ? module.tracks : ['Both', ...module.tracks];
}

export function mediaFolder(module, track) {
  return [module.id, track === 'Both' ? 'shared' : track === 'Academic' ? 'academic' : 'general'];
}

export function matchesMediaScope(file, moduleId, track) {
  return !file.module || (file.module === moduleId && (file.track === 'Both' || file.track === track));
}
