import { describe, expect, it } from 'vitest';
import { parseHash } from './useHashRoute';

describe('parseHash', () => {
  it('reads every screen', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#/')).toEqual({ name: 'home' });
    expect(parseHash('#/what')).toEqual({ name: 'what' });
    expect(parseHash('#/add')).toEqual({ name: 'add' });
    expect(parseHash('#/shopping')).toEqual({ name: 'shopping' });
    expect(parseHash('#/settings')).toEqual({ name: 'settings' });
    expect(parseHash('#/category/soups')).toEqual({ name: 'category', category: 'soups' });
    expect(parseHash('#/category/favorites')).toEqual({ name: 'category', category: 'favorites' });
    expect(parseHash('#/new/abc')).toEqual({ name: 'new', draftId: 'abc' });
    expect(parseHash('#/import/xyz')).toEqual({ name: 'import', data: 'xyz' });
  });
  it('reads recipe pages, including ids with Hebrew', () => {
    expect(parseHash('#/recipe/r1')).toEqual({ name: 'recipe', id: 'r1' });
    expect(parseHash('#/recipe/r1/cook')).toEqual({ name: 'cook', id: 'r1' });
    expect(parseHash('#/recipe/r1/edit')).toEqual({ name: 'edit', id: 'r1' });
    expect(parseHash(`#/recipe/${encodeURIComponent('עוגה/1')}`)).toEqual({ name: 'recipe', id: 'עוגה/1' });
  });
  it('still understands addresses from version 1', () => {
    expect(parseHash('#/fridge')).toEqual({ name: 'what' });
    expect(parseHash('#/book')).toEqual({ name: 'settings' });
    expect(parseHash('#/new')).toEqual({ name: 'add' });
  });
  it('falls back to home for anything broken', () => {
    for (const bad of ['#/nope', '#/recipe', '#/category/xx', '#/import', '#/%E0%A4%A']) expect(parseHash(bad)).toEqual({ name: 'home' });
  });
});
