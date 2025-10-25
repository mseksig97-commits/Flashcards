interface CacheItem<T> {
  data: T;
  timestamp: number;
  expiresIn?: number;
}

class CacheService {
  private static instance: CacheService;
  private cache: Map<string, CacheItem<any>> = new Map();
  private readonly DEFAULT_EXPIRATION = 5 * 60 * 1000; // 5 minutes

  private constructor() {
    // Nettoyage périodique du cache
    setInterval(() => this.cleanup(), 60 * 1000); // Toutes les minutes
  }

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  public set<T>(key: string, data: T, expiresIn: number = this.DEFAULT_EXPIRATION): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      expiresIn,
    });
  }

  public get<T>(key: string): T | null {
    const item = this.cache.get(key);
    
    if (!item) return null;

    // Vérifier si l'élément est expiré
    if (item.expiresIn && Date.now() - item.timestamp > item.expiresIn) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  public has(key: string): boolean {
    const item = this.cache.get(key);
    if (!item) return false;

    // Vérifier si l'élément est expiré
    if (item.expiresIn && Date.now() - item.timestamp > item.expiresIn) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  public delete(key: string): void {
    this.cache.delete(key);
  }

  public clear(): void {
    this.cache.clear();
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (item.expiresIn && now - item.timestamp > item.expiresIn) {
        this.cache.delete(key);
      }
    }
  }
}

export const cache = CacheService.getInstance();
export default cache;