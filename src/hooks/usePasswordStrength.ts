import { useMemo } from "react";

export type PasswordRules = {
  minLength: number;
  requireUpper: boolean;
  requireLower: boolean;
  requireNumber: boolean;
  requireSymbol: boolean;
};

export const defaultRules: PasswordRules = {
  minLength: 12,
  requireUpper: true,
  requireLower: true,
  requireNumber: true,
  requireSymbol: true,
};

export type PasswordValidation = {
  pass: boolean;
  lengthOk: boolean;
  upperOk: boolean;
  lowerOk: boolean;
  numberOk: boolean;
  symbolOk: boolean;
  unmetMessages: string[];
};

export type PasswordStrength = {
  score: number; // 0-100
  label: "Very weak" | "Weak" | "Medium" | "Strong" | "Very strong";
};

const upperRe = /[A-Z]/;
const lowerRe = /[a-z]/;
const numberRe = /[0-9]/;
const symbolRe = /[^A-Za-z0-9]/;

export function validatePasswordRules(password: string, rules: PasswordRules = defaultRules): PasswordValidation {
  const lengthOk = password.length >= rules.minLength;
  const upperOk = !rules.requireUpper || upperRe.test(password);
  const lowerOk = !rules.requireLower || lowerRe.test(password);
  const numberOk = !rules.requireNumber || numberRe.test(password);
  const symbolOk = !rules.requireSymbol || symbolRe.test(password);

  const unmetMessages: string[] = [];
  if (!lengthOk) unmetMessages.push(`at least ${rules.minLength} characters`);
  if (!upperOk) unmetMessages.push("an uppercase letter");
  if (!lowerOk) unmetMessages.push("a lowercase letter");
  if (!numberOk) unmetMessages.push("a number");
  if (!symbolOk) unmetMessages.push("a symbol");

  return {
    pass: lengthOk && upperOk && lowerOk && numberOk && symbolOk,
    lengthOk,
    upperOk,
    lowerOk,
    numberOk,
    symbolOk,
    unmetMessages,
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  // Simple heuristic: base on variety and length
  let score = 0;
  const variety = [upperRe.test(password), lowerRe.test(password), numberRe.test(password), symbolRe.test(password)].filter(Boolean).length;

  score += Math.min(60, password.length * 4); // length up to 60
  score += variety * 10; // 0-40
  if (password.length >= 16) score += 10;

  score = Math.max(0, Math.min(100, score));

  let label: PasswordStrength["label"] = "Very weak";
  if (score >= 80) label = "Very strong";
  else if (score >= 65) label = "Strong";
  else if (score >= 45) label = "Medium";
  else if (score >= 25) label = "Weak";

  return { score, label };
}

export function usePasswordStrength(password: string, rules: PasswordRules = defaultRules) {
  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const validation = useMemo(() => validatePasswordRules(password, rules), [password, rules]);
  return { strength, validation };
}
