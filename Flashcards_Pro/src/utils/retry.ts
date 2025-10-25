import { logger } from './logger';

interface RetryOptions {
  maxAttempts?: number;
  delay?: number;
  backoff?: boolean;
}

export class RetryService {
  private static instance: RetryService;

  private constructor() {}

  public static getInstance(): RetryService {
    if (!RetryService.instance) {
      RetryService.instance = new RetryService();
    }
    return RetryService.instance;
  }

  public async retry<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const maxAttempts = options.maxAttempts || 3;
    const initialDelay = options.delay || 1000;
    const useBackoff = options.backoff ?? true;

    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === maxAttempts) {
          logger.error(`Échec de l'opération après ${maxAttempts} tentatives:`, error);
          throw error;
        }

        const delay = useBackoff
          ? initialDelay * Math.pow(2, attempt - 1)
          : initialDelay;

        logger.warn(
          `Tentative ${attempt}/${maxAttempts} échouée, nouvelle tentative dans ${delay}ms`,
          error
        );

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  }

  public async withFallback<T>(
    primary: () => Promise<T>,
    fallback: () => Promise<T>
  ): Promise<T> {
    try {
      return await primary();
    } catch (error) {
      logger.warn('Opération principale échouée, utilisation du fallback:', error);
      return await fallback();
    }
  }
}

export const retry = RetryService.getInstance();
export default retry;