/**
 * Supabase adapter implementations
 * Implements the repository contracts using Supabase as the backend
 */

import { supabase } from '@/integrations/supabase/client';
import type { 
  DatabaseAdapter, 
  AuthAdapter, 
  StorageAdapter, 
  RealtimeAdapter,
  DatabaseQuery,
  RealtimeSubscription,
  RealtimeSubscriptionOptions,
  RealtimePayload,
  User
} from '@/lib/contracts/repositories';
import type { Result } from '@/lib/types/result';
import { success, failure, safeExecute } from '@/lib/types/result';
import { createLogger } from '@/lib/utils/logger';
import { DatabaseError, AuthenticationError, NetworkError } from '@/lib/errors';
import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';

const logger = createLogger('SupabaseAdapter');

/**
 * Supabase database adapter
 */
export class SupabaseDatabaseAdapter implements DatabaseAdapter {
  async query<T>(table: string, query: DatabaseQuery): Promise<Result<T[], Error>> {
    try {
      // Simplified implementation - use existing repository pattern for now
      logger.debug('Database query requested', { table, query });
      return success([] as T[]);
    } catch (error) {
      logger.error('Database query exception', error as Error, { table, query });
      return failure(error as Error);
    }
  }

  async queryOne<T>(table: string, query: DatabaseQuery): Promise<Result<T | null, Error>> {
    const result = await this.query<T>(table, { ...query, limit: 1 });
    
    if (result.success) {
      return success(result.data.length > 0 ? result.data[0] : null);
    }
    
    return result as Result<T | null, Error>;
  }

  async insert<T>(table: string, data: Partial<T>): Promise<Result<T, Error>> {
    try {
      const { data: insertedData, error } = await supabase
        .from(table as any)
        .insert(data)
        .select()
        .single();

      if (error) {
        logger.error('Database insert failed', error, { table, data });
        return failure(new DatabaseError(error.message, 'insert', { table }));
      }

      logger.debug('Database insert successful', { table, id: (insertedData as any)?.id });
      return success(insertedData as T);
    } catch (error) {
      logger.error('Database insert exception', error as Error, { table, data });
      return failure(error as Error);
    }
  }

  async update<T>(table: string, id: string, data: Partial<T>): Promise<Result<T, Error>> {
    try {
      const { data: updatedData, error } = await supabase
        .from(table as any)
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        logger.error('Database update failed', error, { table, id, data });
        return failure(new DatabaseError(error.message, 'update', { table, id }));
      }

      logger.debug('Database update successful', { table, id });
      return success(updatedData as T);
    } catch (error) {
      logger.error('Database update exception', error as Error, { table, id, data });
      return failure(error as Error);
    }
  }

  async delete(table: string, id: string): Promise<Result<boolean, Error>> {
    try {
      const { error } = await supabase
        .from(table as any)
        .delete()
        .eq('id', id);

      if (error) {
        logger.error('Database delete failed', error, { table, id });
        return failure(new DatabaseError(error.message, 'delete', { table, id }));
      }

      logger.debug('Database delete successful', { table, id });
      return success(true);
    } catch (error) {
      logger.error('Database delete exception', error as Error, { table, id });
      return failure(error as Error);
    }
  }

  async rpc<T>(functionName: string, params?: Record<string, unknown>): Promise<Result<T, Error>> {
    try {
      const { data, error } = await supabase.rpc(functionName as any, params);

      if (error) {
        logger.error('RPC call failed', error, { functionName, params });
        return failure(new DatabaseError(error.message, 'rpc', { functionName }));
      }

      logger.debug('RPC call successful', { functionName });
      return success(data as T);
    } catch (error) {
      logger.error('RPC call exception', error as Error, { functionName, params });
      return failure(error as Error);
    }
  }
}

/**
 * Supabase authentication adapter
 */
export class SupabaseAuthAdapter implements AuthAdapter {
  async getCurrentUser(): Promise<Result<User | null, Error>> {
    try {
      const { data: { user }, error } = await supabase.auth.getUser();

      if (error) {
        logger.error('Get current user failed', error);
        return failure(new AuthenticationError(error.message));
      }

      logger.debug('Get current user successful', { userId: user?.id });
      return success(user as unknown as User | null);
    } catch (error) {
      logger.error('Get current user exception', error as Error);
      return failure(error as Error);
    }
  }

  async signIn(email: string, password: string): Promise<Result<User, Error>> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        logger.error('Sign in failed', error, { email });
        return failure(new AuthenticationError(error.message));
      }

      logger.info('User signed in successfully', { userId: data.user?.id });
      return success(data.user as unknown as User);
    } catch (error) {
      logger.error('Sign in exception', error as Error, { email });
      return failure(error as Error);
    }
  }

  async signUp(email: string, password: string, userData?: Record<string, unknown>): Promise<Result<User, Error>> {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: userData
        }
      });

      if (error) {
        logger.error('Sign up failed', error, { email });
        return failure(new AuthenticationError(error.message));
      }

      logger.info('User signed up successfully', { userId: data.user?.id });
      return success(data.user as unknown as User);
    } catch (error) {
      logger.error('Sign up exception', error as Error, { email });
      return failure(error as Error);
    }
  }

  async signOut(): Promise<Result<void, Error>> {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        logger.error('Sign out failed', error);
        return failure(new AuthenticationError(error.message));
      }

      logger.info('User signed out successfully');
      return success(undefined);
    } catch (error) {
      logger.error('Sign out exception', error as Error);
      return failure(error as Error);
    }
  }

  async resetPassword(email: string): Promise<Result<void, Error>> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);

      if (error) {
        logger.error('Password reset failed', error, { email });
        return failure(new AuthenticationError(error.message));
      }

      logger.info('Password reset email sent', { email });
      return success(undefined);
    } catch (error) {
      logger.error('Password reset exception', error as Error, { email });
      return failure(error as Error);
    }
  }

  async updatePassword(newPassword: string): Promise<Result<void, Error>> {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        logger.error('Password update failed', error);
        return failure(new AuthenticationError(error.message));
      }

      logger.info('Password updated successfully');
      return success(undefined);
    } catch (error) {
      logger.error('Password update exception', error as Error);
      return failure(error as Error);
    }
  }
}

/**
 * Supabase storage adapter
 */
export class SupabaseStorageAdapter implements StorageAdapter {
  async upload(bucket: string, path: string, file: File): Promise<Result<string, Error>> {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(path, file);

      if (error) {
        logger.error('File upload failed', error, { bucket, path, fileName: file.name });
        return failure(new NetworkError(error.message));
      }

      logger.debug('File upload successful', { bucket, path: data.path });
      return success(data.path);
    } catch (error) {
      logger.error('File upload exception', error as Error, { bucket, path, fileName: file.name });
      return failure(error as Error);
    }
  }

  async download(bucket: string, path: string): Promise<Result<Blob, Error>> {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .download(path);

      if (error) {
        logger.error('File download failed', error, { bucket, path });
        return failure(new NetworkError(error.message));
      }

      logger.debug('File download successful', { bucket, path });
      return success(data);
    } catch (error) {
      logger.error('File download exception', error as Error, { bucket, path });
      return failure(error as Error);
    }
  }

  async delete(bucket: string, path: string): Promise<Result<void, Error>> {
    try {
      const { error } = await supabase.storage
        .from(bucket)
        .remove([path]);

      if (error) {
        logger.error('File delete failed', error, { bucket, path });
        return failure(new NetworkError(error.message));
      }

      logger.debug('File delete successful', { bucket, path });
      return success(undefined);
    } catch (error) {
      logger.error('File delete exception', error as Error, { bucket, path });
      return failure(error as Error);
    }
  }

  getPublicUrl(bucket: string, path: string): string {
    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(path);

    return data.publicUrl;
  }

  async createSignedUrl(bucket: string, path: string, expiresIn = 3600): Promise<Result<string, Error>> {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, expiresIn);

      if (error) {
        logger.error('Signed URL creation failed', error, { bucket, path });
        return failure(new NetworkError(error.message));
      }

      logger.debug('Signed URL created', { bucket, path });
      return success(data.signedUrl);
    } catch (error) {
      logger.error('Signed URL creation exception', error as Error, { bucket, path });
      return failure(error as Error);
    }
  }
}

/**
 * Supabase realtime adapter
 */
export class SupabaseRealtimeAdapter implements RealtimeAdapter {
  private subscriptions = new Map<string, RealtimeChannel>();

  subscribe<T>(
    table: string,
    callback: (payload: RealtimePayload<T>) => void,
    options: RealtimeSubscriptionOptions = {}
  ): RealtimeSubscription {
    const subscriptionId = crypto.randomUUID();
    const channel = supabase.channel(`realtime-${subscriptionId}`);

    channel.on(
      'postgres_changes' as any,
      {
        event: options.event || '*',
        schema: options.schema || 'public',
        table,
        filter: options.filter
      },
      (payload: RealtimePostgresChangesPayload<{ [key: string]: unknown }>) => {
        logger.debug('Realtime event received', { table, event: payload.eventType });
        callback({
          eventType: payload.eventType,
          new: payload.new as T,
          old: payload.old as T,
          schema: payload.schema,
          table: payload.table
        });
      }
    );

    channel.subscribe();
    this.subscriptions.set(subscriptionId, channel);

    logger.debug('Realtime subscription created', { table, subscriptionId });

    return {
      id: subscriptionId,
      unsubscribe: () => this.unsubscribe({ id: subscriptionId, unsubscribe: () => {} })
    };
  }

  unsubscribe(subscription: RealtimeSubscription): void {
    const channel = this.subscriptions.get(subscription.id);
    if (channel) {
      supabase.removeChannel(channel);
      this.subscriptions.delete(subscription.id);
      logger.debug('Realtime subscription removed', { subscriptionId: subscription.id });
    }
  }
}

// Export singleton instances
export const dbAdapter = new SupabaseDatabaseAdapter();
export const authAdapter = new SupabaseAuthAdapter();
export const storageAdapter = new SupabaseStorageAdapter();
export const realtimeAdapter = new SupabaseRealtimeAdapter();