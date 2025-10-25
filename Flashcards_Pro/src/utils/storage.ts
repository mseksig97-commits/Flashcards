import { logger } from './logger';
import LZString from 'lz-string';

interface StorageOptions {
  compression?: boolean;
  expiresIn?: number; // en millisecondes
}

class StorageManager {
  private static instance: StorageManager;
  private readonly MAX_STORAGE_SIZE = 5 * 1024 * 1024; // 5MB

  private constructor() {}

  public static getInstance(): StorageManager {
    if (!StorageManager.instance) {
      StorageManager.instance = new StorageManager();
    }
    return StorageManager.instance;
  }

  private checkStorageAvailability(): boolean {
    const testKey = '_test_storage_';
    try {
      localStorage.setItem(testKey, testKey);
      localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  private getStorageUsage(): number {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const value = localStorage.getItem(key);
        if (value) {
          total += key.length + value.length;
        }
      }
    }
    return total;
  }

  private hasEnoughSpace(data: string): boolean {
    const size = data.length * 2; // Approximation de la taille en octets
    return this.getStorageUsage() + size <= this.MAX_STORAGE_SIZE;
  }

  private compress(data: string): string {
    return LZString.compress(data);
  }

  private decompress(data: string): string {
    return LZString.decompress(data) || '';
  }

  public async set<T>(key: string, value: T, options: StorageOptions = {}): Promise<boolean> {
    try {
      if (!this.checkStorageAvailability()) {
        throw new Error('LocalStorage n\'est pas disponible');
      }

      const data = JSON.stringify({
        value,
        timestamp: Date.now(),
        expiresIn: options.expiresIn,
      });

      const finalData = options.compression ? this.compress(data) : data;

      if (!this.hasEnoughSpace(finalData)) {
        this.cleanup();
        if (!this.hasEnoughSpace(finalData)) {
          throw new Error('Espace de stockage insuffisant');
        }
      }

      localStorage.setItem(key, finalData);
      return true;
    } catch (error) {
      logger.error(`Erreur lors de la sauvegarde de ${key}:`, error);
      return false;
    }
  }

  public get<T>(key: string, options: StorageOptions = {}): T | null {
    try {
      const rawData = localStorage.getItem(key);
      if (!rawData) return null;

      const data = options.compression ? this.decompress(rawData) : rawData;
      const parsed = JSON.parse(data);

      if (parsed.expiresIn && Date.now() - parsed.timestamp > parsed.expiresIn) {
        localStorage.removeItem(key);
        return null;
      }

      return parsed.value;
    } catch (error) {
      logger.error(`Erreur lors de la lecture de ${key}:`, error);
      return null;
    }
  }

  public async cleanup(): Promise<void> {
    try {
      const keys = Object.keys(localStorage);
      let removed = 0;

      // Supprimer les données expirées
      for (const key of keys) {
        const rawData = localStorage.getItem(key);
        if (rawData) {
          try {
            const parsed = JSON.parse(rawData);
            if (parsed.expiresIn && Date.now() - parsed.timestamp > parsed.expiresIn) {
              localStorage.removeItem(key);
              removed++;
            }
          } catch {
            // Ignorer les données non-JSON
          }
        }
      }

      logger.info(`Nettoyage du stockage terminé. ${removed} éléments supprimés.`);
    } catch (error) {
      logger.error('Erreur lors du nettoyage du stockage:', error);
    }
  }
}

export const storage = StorageManager.getInstance();
export default storage;