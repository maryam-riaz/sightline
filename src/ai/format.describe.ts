/**
 * Describe-mode wording. Owner: Member 1. Tests: format.test.ts.
 *
 * TODO (Member 1):
 *  [ ] tune wording with real users at the pilot (Day 5)
 *  [ ] keep "short" to roughly one breath (~20 words)
 */
import type { DescribeResponse, Detail, SceneObject } from '../../shared/schemas';
import { capitalize, lowerFirst } from './format.common';

const DISTANCE_WORDS: Record<SceneObject['distance'], string> = {
  near: 'close',
  medium: '',
  far: 'far',
  unknown: '',
};

export function describeObject(o: SceneObject): string {
  const where = o.direction === 12 ? 'ahead' : `at ${o.direction} o'clock`;
  const dist = DISTANCE_WORDS[o.distance];
  const name = o.confidence === 'low' ? `maybe a ${o.name}` : `${article(o.name)} ${o.name}`;
  return [name, where, dist].filter(Boolean).join(', ');
}

function article(word: string): string {
  return /^[aeiou]/i.test(word) ? 'an' : 'a';
}

export function formatDescribe(res: DescribeResponse, detail: Detail): string {
  const prefix = res.confidence === 'low' ? 'I think this is ' : '';
  const summary = prefix ? prefix + lowerFirst(res.summary) : res.summary;
  const limit = detail === 'short' ? 3 : 6;
  const objects = res.objects.slice(0, limit).map(describeObject);
  if (objects.length === 0) return summary;
  return `${summary} ${objects.map(capitalize).join('. ')}.`;
}
