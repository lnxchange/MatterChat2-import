import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { useRole } from "@/hooks/useRole";

export function PlatformSettings() {
  const { isAdmin } = useRole();
  const { code, updateCurrency } = useCurrency();
  const [value, setValue] = useState<string>(code || "AUD");
  const { toast } = useToast();

  if (!isAdmin) {
    return null;
  }

  const handleSave = async () => {
    const res = await updateCurrency(value);
    if (res.success) {
      toast({ title: "Settings saved", description: `Default currency set to ${value}` });
    } else {
      toast({ title: "Failed to save", description: res.error || "", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Platform Settings</CardTitle>
        <CardDescription>Control global platform configuration</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Default Currency</label>
            <Select value={value} onValueChange={setValue}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select currency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AUD">AUD — Australian Dollar</SelectItem>
                <SelectItem value="USD">USD — US Dollar</SelectItem>
                <SelectItem value="EUR">EUR — Euro</SelectItem>
                <SelectItem value="GBP">GBP — British Pound</SelectItem>
                <SelectItem value="NZD">NZD — New Zealand Dollar</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={handleSave}>Save Changes</Button>
        </div>
      </CardContent>
    </Card>
  );
}
