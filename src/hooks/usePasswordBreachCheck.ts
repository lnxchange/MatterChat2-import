import { useCallback } from "react";

// Converts an ArrayBuffer to an uppercase hex string
function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const hex: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    const byteHex = bytes[i].toString(16).padStart(2, "0");
    hex.push(byteHex);
  }
  return hex.join("").toUpperCase();
}

async function sha1Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await crypto.subtle.digest("SHA-1", data);
  return bufferToHex(digest);
}

export interface BreachCheckResult {
  breached: boolean;
  count: number;
}

export function usePasswordBreachCheck() {
  const checkPassword = useCallback(async (password: string): Promise<BreachCheckResult> => {
    try {
      const hash = await sha1Hex(password);
      const prefix = hash.slice(0, 5);
      const suffix = hash.slice(5);

      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: {
          // Padding reduces the ability to infer the password from response size
          "Add-Padding": "true",
        },
      });

      if (!res.ok) {
        // If the API is unreachable, fail open (do not block user), but report as not breached
        return { breached: false, count: 0 };
      }

      const text = await res.text();
      const lines = text.split("\n");
      for (const line of lines) {
        const [hashSuffix, countStr] = line.trim().split(":");
        if (!hashSuffix || !countStr) continue;
        if (hashSuffix.toUpperCase() === suffix) {
          const count = parseInt(countStr, 10) || 0;
          return { breached: count > 0, count };
        }
      }

      return { breached: false, count: 0 };
    } catch (e) {
      // Network/crypto errors: fail open
      return { breached: false, count: 0 };
    }
  }, []);

  return { checkPassword };
}
