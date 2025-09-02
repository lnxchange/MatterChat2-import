/**
 * Centralized notification and toast management
 * Provides consistent notification handling across the application
 */

import { toast } from "@/hooks/use-toast";

export interface NotificationOptions {
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
  duration?: number;
}

export interface ToastNotification {
  id: string;
  title: string;
  description?: string;
  variant: 'default' | 'destructive';
  timestamp: Date;
}

class NotificationManager {
  private notifications: ToastNotification[] = [];
  private maxNotifications = 10;

  /**
   * Shows a success notification
   */
  success(title: string, description?: string, duration?: number): void {
    this.show({
      title,
      description,
      variant: 'default',
      duration
    });
  }

  /**
   * Shows an error notification
   */
  error(title: string, description?: string, duration?: number): void {
    this.show({
      title,
      description,
      variant: 'destructive',
      duration
    });
  }

  /**
   * Shows an info notification
   */
  info(title: string, description?: string, duration?: number): void {
    this.show({
      title,
      description,
      variant: 'default',
      duration
    });
  }

  /**
   * Shows a warning notification
   */
  warning(title: string, description?: string, duration?: number): void {
    this.show({
      title: title || 'Warning',
      description,
      variant: 'default',
      duration
    });
  }

  /**
   * Shows a generic notification
   */
  private show(options: NotificationOptions): void {
    const notification: ToastNotification = {
      id: crypto.randomUUID(),
      title: options.title,
      description: options.description,
      variant: options.variant || 'default',
      timestamp: new Date()
    };

    // Add to history
    this.notifications.unshift(notification);
    if (this.notifications.length > this.maxNotifications) {
      this.notifications = this.notifications.slice(0, this.maxNotifications);
    }

    // Show toast
    toast({
      title: options.title,
      description: options.description,
      variant: options.variant,
      duration: options.duration
    });
  }

  /**
   * Gets recent notifications
   */
  getRecentNotifications(count = 5): ToastNotification[] {
    return this.notifications.slice(0, count);
  }

  /**
   * Clears notification history
   */
  clearHistory(): void {
    this.notifications = [];
  }
}

export const notifications = new NotificationManager();

// Convenience exports
export const showSuccess = notifications.success.bind(notifications);
export const showError = notifications.error.bind(notifications);
export const showInfo = notifications.info.bind(notifications);
export const showWarning = notifications.warning.bind(notifications);

/**
 * Predefined notification messages for common scenarios
 */
export const NOTIFICATION_MESSAGES = {
  // Authentication
  LOGIN_SUCCESS: 'Welcome back!',
  LOGIN_ERROR: 'Login failed',
  LOGOUT_SUCCESS: 'You have been logged out',
  
  // Jobs
  JOB_CREATED: 'Job posted successfully',
  JOB_UPDATED: 'Job updated successfully',
  JOB_DELETED: 'Job deleted successfully',
  JOB_APPLICATION_SENT: 'Your response has been submitted',
  JOB_APPLICATION_ERROR: 'Failed to submit response',
  
  // Responses
  RESPONSE_ACCEPTED: 'Response accepted successfully',
  RESPONSE_REJECTED: 'Response has been rejected',
  COUNTER_OFFER_SENT: 'Counter offer sent successfully',
  COUNTER_OFFER_ERROR: 'Failed to send counter offer',
  
  // File uploads
  FILE_UPLOAD_SUCCESS: 'File uploaded successfully',
  FILE_UPLOAD_ERROR: 'Failed to upload file',
  FILE_TOO_LARGE: 'File size exceeds limit',
  INVALID_FILE_TYPE: 'Invalid file type',
  
  // General errors
  NETWORK_ERROR: 'Network error occurred',
  PERMISSION_DENIED: 'Permission denied',
  NOT_FOUND: 'Resource not found',
  VALIDATION_ERROR: 'Please check your input',
  UNEXPECTED_ERROR: 'An unexpected error occurred'
} as const;

/**
 * Quick notification functions using predefined messages
 */
export function showJobSuccess(action: 'created' | 'updated' | 'deleted'): void {
  const messages = {
    created: NOTIFICATION_MESSAGES.JOB_CREATED,
    updated: NOTIFICATION_MESSAGES.JOB_UPDATED,
    deleted: NOTIFICATION_MESSAGES.JOB_DELETED
  };
  showSuccess(messages[action]);
}

export function showUploadError(reason: 'size' | 'type' | 'network'): void {
  const messages = {
    size: NOTIFICATION_MESSAGES.FILE_TOO_LARGE,
    type: NOTIFICATION_MESSAGES.INVALID_FILE_TYPE,
    network: NOTIFICATION_MESSAGES.FILE_UPLOAD_ERROR
  };
  showError(messages[reason]);
}