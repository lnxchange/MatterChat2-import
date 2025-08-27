import React from "react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Check, X } from "lucide-react";
import { defaultRules, usePasswordStrength } from "@/hooks/usePasswordStrength";

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { strength, validation } = usePasswordStrength(password, defaultRules);

  const Rule = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
    <div className="flex items-center gap-2 text-sm">
      {ok ? (
        <Check className="h-4 w-4 text-muted-foreground" />
      ) : (
        <X className="h-4 w-4 text-muted-foreground" />
      )}
      <span className={ok ? "text-muted-foreground" : "text-muted-foreground"}>{children}</span>
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Password strength</span>
        <Badge variant="secondary" className="text-xs">{strength.label}</Badge>
      </div>
      <Progress value={strength.score} />
      <div className="grid grid-cols-2 gap-2 mt-2">
        <Rule ok={validation.lengthOk}>At least {defaultRules.minLength} characters</Rule>
        <Rule ok={validation.upperOk}>At least one uppercase letter</Rule>
        <Rule ok={validation.lowerOk}>At least one lowercase letter</Rule>
        <Rule ok={validation.numberOk}>At least one number</Rule>
        <Rule ok={validation.symbolOk}>At least one symbol</Rule>
      </div>
    </div>
  );
}

export default PasswordStrengthMeter;
