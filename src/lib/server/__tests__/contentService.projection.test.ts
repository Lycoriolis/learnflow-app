import { describe, it, expect } from 'vitest';
import {
  toContentSummary,
  toContentDetail,
  type ServerContentNode
} from '../contentService';
import { ExerciseContentService } from '$lib/services/exercises/exerciseContentService';
import { load as loadHome } from '../../../routes/+page.server';
import { load as loadAdminCourses } from '../../../routes/admin/courses/+page.server';
import { load as loadCategorySlug } from '../../../routes/category/[slug]/+page.server';
import { load as loadCoursesLayout } from '../../../routes/courses/+layout.server';
import { load as loadCourses } from '../../../routes/courses/+page.server';
import { load as loadCoursesBrowse } from '../../../routes/courses/browse/+page.server';
import { load as loadCoursesSearch } from '../../../routes/courses/search/+page.server';
import { load as loadCoursesCategory } from '../../../routes/courses/category/[id]/+page.server';
import { load as loadExercises } from '../../../routes/exercises/+page.server';
import { load as loadExerciseContentPath } from '../../../routes/exercises/[...contentPath]/+page.server';

function findForbiddenKeys(value: unknown, forbidden: string[], currentPath = '$'): string[] {
  const hits: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, forbidden, `${currentPath}[${index}]`));
    });
  } else if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      const nextPath = `${currentPath}.${key}`;
      if (forbidden.includes(key)) {
        hits.push(nextPath);
      }
      hits.push(...findForbiddenKeys(nested, forbidden, nextPath));
    }
  }
  return hits;
}

describe('contentService projection helpers', () => {
  const sampleNode: ServerContentNode = {
    id: 'calculs-algebriques',
    title: 'Calculs Algébriques',
    description: 'Exercices sur les sommes et produits',
    order: 2,
    contentType: 'exercise',
    tags: ['algèbre', 'mpsi'],
    difficulty: 'intermediate',
    estimatedTime: '30 min',
    category: 'maths',
    categoryPath: 'maths/mpsi-maths',
    featured: true,
    contentPath: '/exercises/maths/mpsi-maths/calculs-algebriques',
    itemType: 'exercise',
    rawMdxContent: '# Exercice 1\nCalculer $\\sum_{k=1}^n k$.',
    filePath: '/app/learnflow-app/static/content/exercises/maths/mpsi-maths/calculs-algebriques.mdx'
  };

  it('toContentSummary strips rawMdxContent and filePath while preserving metadata', () => {
    const summary = toContentSummary(sampleNode);

    expect('rawMdxContent' in summary).toBe(false);
    expect('filePath' in summary).toBe(false);
    expect(summary).toEqual({
      id: 'calculs-algebriques',
      title: 'Calculs Algébriques',
      description: 'Exercices sur les sommes et produits',
      order: 2,
      contentType: 'exercise',
      tags: ['algèbre', 'mpsi'],
      difficulty: 'intermediate',
      estimatedTime: '30 min',
      category: 'maths',
      categoryPath: 'maths/mpsi-maths',
      featured: true,
      contentPath: '/exercises/maths/mpsi-maths/calculs-algebriques',
      itemType: 'exercise'
    });
  });

  it('toContentDetail strips rawMdxContent and filePath and exposes body once under content', () => {
    const detail = toContentDetail(sampleNode);

    expect('rawMdxContent' in detail).toBe(false);
    expect('filePath' in detail).toBe(false);
    expect(detail.content).toBe(sampleNode.rawMdxContent);
    expect(detail.id).toBe(sampleNode.id);
    expect(detail.title).toBe(sampleNode.title);
    expect(detail.contentPath).toBe(sampleNode.contentPath);
  });
});

describe('server loaders omit rawMdxContent and filePath', () => {
  it('courses/+layout.server.ts projects currentCourseOverview and siblingLessons', async () => {
    const data = (await loadCoursesLayout({
      params: { slug: 'maths/mpsi-maths/calculs-algebriques' },
      route: { id: '/courses/[...slug]' }
    } as any)) as any;

    expect(data.currentCourseOverview).toBeTruthy();
    expect(data.siblingLessons.length).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
  });

  it('courses/+page.server.ts projects courses list', async () => {
    const data = (await loadCourses({} as any)) as any;

    expect(data.courses.length).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
  });

  it('courses/browse/+page.server.ts projects contentTree children without breaking category matching', async () => {
    const data = (await loadCoursesBrowse({} as any)) as any;

    expect(data.contentTree.length).toBeGreaterThan(0);
    expect(data.totalCourses).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
  });

  it('courses/search/+page.server.ts projects allCourses', async () => {
    const data = (await loadCoursesSearch({
      url: new URL('http://localhost/courses/search?q=maths')
    } as any)) as any;

    expect(data.allCourses.length).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
  });

  it('courses/category/[id]/+page.server.ts projects category courses', async () => {
    const browseData = (await loadCoursesBrowse({} as any)) as any;
    const firstCategory = browseData.contentTree.find((c: any) => c.id !== 'uncategorized');
    expect(firstCategory).toBeTruthy();

    const data = (await loadCoursesCategory({
      params: { id: firstCategory!.id }
    } as any)) as any;

    expect(data.courses.length).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
  });

  it('root +page.server.ts, admin/courses, category/[slug], and exercises/+page.server.ts omit rawMdxContent and filePath', async () => {
    const homeData = await loadHome({ locals: {} } as any);
    expect(findForbiddenKeys(homeData, ['rawMdxContent', 'filePath'])).toEqual([]);

    const adminData = await loadAdminCourses({} as any);
    expect(findForbiddenKeys(adminData, ['rawMdxContent', 'filePath'])).toEqual([]);

    const categoryData = await loadCategorySlug({ params: { slug: 'maths' } } as any);
    expect(findForbiddenKeys(categoryData, ['rawMdxContent', 'filePath'])).toEqual([]);

    const exercisesData = (await loadExercises({
      url: new URL('http://localhost/exercises')
    } as any)) as any;
    expect(exercisesData.categories.length).toBeGreaterThan(0);
    expect(findForbiddenKeys(exercisesData, ['rawMdxContent', 'filePath'])).toEqual([]);
  });

  it('exercises/[...contentPath]/+page.server.ts uses content once on categoryNode and strips body/filePath on items', async () => {
    const data = await loadExerciseContentPath({
      params: { contentPath: 'maths/mpsi-maths' },
      url: new URL('http://localhost/exercises/maths/mpsi-maths')
    } as any);

    expect(data.type).toBe('category');
    expect(typeof data.categoryNode?.content).toBe('string');
    expect(data.items?.length).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
    expect(findForbiddenKeys(data.items, ['content'])).toEqual([]);
  });

  it('exercises/[...contentPath]/+page.server.ts uses content once on leaf exercise and strips body/filePath on relatedExercises', async () => {
    const data = await loadExerciseContentPath({
      params: { contentPath: 'maths/mpsi-maths/calculs-algebriques' },
      url: new URL('http://localhost/exercises/maths/mpsi-maths/calculs-algebriques')
    } as any);

    expect(data.type).toBe('exercise');
    expect(typeof data.exercise?.content).toBe('string');
    expect((data.exercise?.content ?? '').length).toBeGreaterThan(0);
    expect(findForbiddenKeys(data, ['rawMdxContent', 'filePath'])).toEqual([]);
    expect(findForbiddenKeys(data.relatedExercises, ['content'])).toEqual([]);
  });

  it('ExerciseContentService.getExercise returns content without duplicating rawMdxContent or leaking filePath', async () => {
    const service = new ExerciseContentService();
    const exercise = await service.getExercise('/exercises/maths/mpsi-maths/calculs-algebriques');

    expect(exercise).toBeTruthy();
    expect(typeof exercise?.content).toBe('string');
    expect((exercise?.content ?? '').length).toBeGreaterThan(0);
    expect(findForbiddenKeys(exercise, ['rawMdxContent', 'filePath'])).toEqual([]);
  });
});
