import type { ModuleId } from '../types.ts';
import { MODULE_BY_ID } from '../data/modules.ts';
import { LESSON_BY_ID } from '../data/questions.ts';

/**
 * Where the learner is, kept in the address so that a reload, a bookmark or the browser's Back button finds the
 * same place: #/lecture/la-03/4 (section 4), #/practice/la-03, #/extra/la-03, #/test/linalg, #/mistakes,
 * #/mistakes/linalg, #/review. Hash addresses, because GitHub Pages has one page for the whole site.
 */
export type Route =
  | { name: 'home' }
  /** `section` counts from 0; the address counts from 1. */
  | { name: 'lecture'; lessonId: string; section: number }
  | { name: 'practice' | 'extra'; lessonId: string }
  | { name: 'test'; moduleId: ModuleId }
  | { name: 'mistakes'; moduleId?: ModuleId }
  | { name: 'review' };

const isLesson = (id: string | undefined): id is string => !!id && Object.hasOwn(LESSON_BY_ID, id);
const isModule = (id: string | undefined): id is ModuleId => !!id && Object.hasOwn(MODULE_BY_ID, id);

/** The route of an address's hash, or null when it names no place in the course. */
export function parseRoute(hash: string): Route | null {
  if (hash === '' || hash === '#' || hash === '#/') return { name: 'home' };
  if (!hash.startsWith('#/')) return null;
  const [name, id, n, ...rest] = hash.slice(2).split('/').map(decodeURIComponent);
  if (rest.length) return null;
  switch (name) {
    case 'lecture': {
      if (!isLesson(id)) return null;
      const section = n === undefined ? 1 : Number(n);
      if (!Number.isInteger(section) || section < 1) return null;
      return { name, lessonId: id, section: Math.min(section, LESSON_BY_ID[id].lecture.length) - 1 };
    }
    case 'practice':
    case 'extra':
      return isLesson(id) && n === undefined ? { name, lessonId: id } : null;
    case 'test':
      return isModule(id) && n === undefined ? { name, moduleId: id } : null;
    case 'mistakes':
      if (n !== undefined) return null;
      if (id === undefined) return { name };
      return isModule(id) ? { name, moduleId: id } : null;
    case 'review':
      return id === undefined ? { name } : null;
    default:
      return null;
  }
}

export function routeHash(r: Route): string {
  switch (r.name) {
    case 'home':
      return '';
    case 'lecture':
      return `#/lecture/${r.lessonId}${r.section > 0 ? `/${r.section + 1}` : ''}`;
    case 'practice':
    case 'extra':
      return `#/${r.name}/${r.lessonId}`;
    case 'test':
      return `#/test/${r.moduleId}`;
    case 'mistakes':
      return r.moduleId ? `#/mistakes/${r.moduleId}` : '#/mistakes';
    case 'review':
      return '#/review';
  }
}

/** The full address of a route on this page (the path stays, the hash changes). */
export const routeUrl = (r: Route) => window.location.pathname + window.location.search + routeHash(r);
