import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Dev-only: Silence harmless postMessage warnings from external scripts/extensions
if (import.meta.env.DEV) {
  const originalPostMessage = window.postMessage;
  const originalConsoleError = console.error;
  
  window.postMessage = function(message: unknown, targetOrigin: string, transfer?: Transferable[]) {
    try {
      return originalPostMessage.call(this, message, targetOrigin, transfer);
    } catch (error: unknown) {
      // Silently ignore postMessage origin mismatch errors from external sources
      if (error instanceof Error && error.message.includes('target origin provided') &&
          (error.message.includes('gptengineer.app') || error.message.includes('localhost:3000'))) {
        return;
      }
      throw error;
    }
  };
  
  console.error = function(...args: unknown[]) {
    const message = (args[0] as Error)?.toString?.() || '';
    // Filter out the specific postMessage warnings
    if (message.includes('Failed to execute \'postMessage\' on \'DOMWindow\'') &&
        (message.includes('gptengineer.app') || message.includes('localhost:3000'))) {
      return;
    }
    return originalConsoleError.apply(this, args);
  };
}

createRoot(document.getElementById("root")!).render(<App />);
