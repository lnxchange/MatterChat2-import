import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Dev-only: Silence harmless postMessage warnings from external scripts/extensions
if (import.meta.env.DEV) {
  const originalPostMessage = window.postMessage;
  const originalConsoleError = console.error;
  
  window.postMessage = function(message: any, targetOrigin: string, transfer?: Transferable[]) {
    try {
      return originalPostMessage.call(this, message, targetOrigin, transfer);
    } catch (error: any) {
      // Silently ignore postMessage origin mismatch errors from external sources
      if (error?.message?.includes('target origin provided') && 
          (error.message.includes('gptengineer.app') || error.message.includes('localhost:3000'))) {
        return;
      }
      throw error;
    }
  };
  
  console.error = function(...args: any[]) {
    const message = args[0]?.toString?.() || '';
    // Filter out the specific postMessage warnings
    if (message.includes('Failed to execute \'postMessage\' on \'DOMWindow\'') &&
        (message.includes('gptengineer.app') || message.includes('localhost:3000'))) {
      return;
    }
    return originalConsoleError.apply(this, args);
  };
}

createRoot(document.getElementById("root")!).render(<App />);
