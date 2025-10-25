import { cache } from '../utils/cache';

describe('CacheService', () => {
  beforeEach(() => {
    cache.clear();
  });

  test('devrait stocker et récupérer des données', () => {
    const testData = { test: 'data' };
    cache.set('testKey', testData);
    expect(cache.get('testKey')).toEqual(testData);
  });

  test('devrait retourner null pour une clé inexistante', () => {
    expect(cache.get('nonexistentKey')).toBeNull();
  });

  test('devrait gérer l\'expiration des données', async () => {
    const testData = { test: 'data' };
    cache.set('expiringKey', testData, 100); // expire après 100ms
    
    expect(cache.get('expiringKey')).toEqual(testData);
    
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(cache.get('expiringKey')).toBeNull();
  });

  test('devrait vérifier correctement l\'existence des données', () => {
    const testData = { test: 'data' };
    cache.set('testKey', testData);
    
    expect(cache.has('testKey')).toBe(true);
    expect(cache.has('nonexistentKey')).toBe(false);
  });

  test('devrait supprimer les données', () => {
    const testData = { test: 'data' };
    cache.set('testKey', testData);
    
    expect(cache.has('testKey')).toBe(true);
    cache.delete('testKey');
    expect(cache.has('testKey')).toBe(false);
  });
});