import { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { AlertCircle, Plus, Trash2, GripVertical, DollarSign, Percent } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Milestone } from '@/types/domains/milestone.types';

interface MilestoneBuilderProps {
  milestones: Milestone[];
  fixedBudget: number;
  onChange: (milestones: Milestone[]) => void;
  disabled?: boolean;
}

export function MilestoneBuilder({ milestones, fixedBudget, onChange, disabled = false }: MilestoneBuilderProps) {
  const [usePercentages, setUsePercentages] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  const totalAmount = milestones.reduce((sum, milestone) => sum + milestone.amount, 0);
  const totalPercentage = milestones.reduce((sum, milestone) => sum + (milestone.percentage || 0), 0);
  const remainingAmount = fixedBudget - totalAmount;
  const remainingPercentage = 100 - totalPercentage;

  // Validation
  useEffect(() => {
    if (milestones.length === 0) {
      setValidationError(null);
      return;
    }

    if (usePercentages) {
      if (Math.abs(totalPercentage - 100) > 0.01) {
        setValidationError(`Milestones must sum to 100%. Currently: ${totalPercentage.toFixed(2)}%`);
      } else {
        setValidationError(null);
      }
    } else {
      if (Math.abs(totalAmount - fixedBudget) > 0.01) {
        setValidationError(`Milestones must sum to $${fixedBudget.toLocaleString()}. Currently: $${totalAmount.toLocaleString()}`);
      } else {
        setValidationError(null);
      }
    }
  }, [milestones, fixedBudget, totalAmount, totalPercentage, usePercentages]);

  const addMilestone = useCallback(() => {
    const newMilestone: Milestone = {
      title: `Milestone ${milestones.length + 1}`,
      description: '',
      amount: usePercentages ? Math.round((remainingPercentage / 100) * fixedBudget) : remainingAmount,
      percentage: usePercentages ? remainingPercentage : Math.round((remainingAmount / fixedBudget) * 100),
      order_index: milestones.length + 1,
      milestone_type: 'deliverable'
    };
    onChange([...milestones, newMilestone]);
  }, [milestones, onChange, usePercentages, remainingAmount, remainingPercentage, fixedBudget]);

  const updateMilestone = useCallback((index: number, updates: Partial<Milestone>) => {
    const updated = [...milestones];
    updated[index] = { ...updated[index], ...updates };

    // Auto-calculate percentage or amount based on input mode
    if (updates.percentage !== undefined && usePercentages) {
      updated[index].amount = Math.round((updates.percentage / 100) * fixedBudget);
    } else if (updates.amount !== undefined && !usePercentages) {
      updated[index].percentage = Math.round((updates.amount / fixedBudget) * 100 * 100) / 100;
    }

    onChange(updated);
  }, [milestones, onChange, usePercentages, fixedBudget]);

  const removeMilestone = useCallback((index: number) => {
    const updated = milestones.filter((_, i) => i !== index);
    // Reorder indices
    updated.forEach((milestone, i) => {
      milestone.order_index = i + 1;
    });
    onChange(updated);
  }, [milestones, onChange]);

  const balanceToTotal = useCallback(() => {
    if (milestones.length === 0) return;

    const updated = [...milestones];
    const lastIndex = updated.length - 1;

    if (usePercentages) {
      const difference = 100 - totalPercentage;
      updated[lastIndex].percentage = (updated[lastIndex].percentage || 0) + difference;
      updated[lastIndex].amount = Math.round((updated[lastIndex].percentage / 100) * fixedBudget);
    } else {
      const difference = fixedBudget - totalAmount;
      updated[lastIndex].amount = updated[lastIndex].amount + difference;
      updated[lastIndex].percentage = Math.round((updated[lastIndex].amount / fixedBudget) * 100 * 100) / 100;
    }

    onChange(updated);
  }, [milestones, onChange, usePercentages, totalAmount, totalPercentage, fixedBudget]);

  const toggleInputMode = useCallback(() => {
    setUsePercentages(!usePercentages);
  }, [usePercentages]);

  if (fixedBudget <= 0) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Please set a fixed budget amount before configuring milestones.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Payment Milestones</CardTitle>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="input-mode" className="text-sm">
                  Input Mode:
                </Label>
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  <Switch
                    id="input-mode"
                    checked={usePercentages}
                    onCheckedChange={toggleInputMode}
                    disabled={disabled}
                  />
                  <Percent className="h-4 w-4" />
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addMilestone}
                disabled={disabled}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Milestone
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4 p-4 bg-muted rounded-lg">
            <div className="text-center">
              <div className="text-sm text-muted-foreground">Total Budget</div>
              <div className="font-semibold">${fixedBudget.toLocaleString()}</div>
            </div>
            <div className="text-center">
              <div className="text-sm text-muted-foreground">Allocated</div>
              <div className="font-semibold">
                ${totalAmount.toLocaleString()} ({totalPercentage.toFixed(1)}%)
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-muted-foreground">Remaining</div>
              <div className={`font-semibold ${remainingAmount < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                ${remainingAmount.toLocaleString()} ({remainingPercentage.toFixed(1)}%)
              </div>
            </div>
          </div>

          {/* Validation Error */}
          {validationError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}

          {/* Milestones */}
          {milestones.map((milestone, index) => (
            <Card key={index} className="relative">
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 mt-2">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                  </div>
                  
                  <div className="flex-1 space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor={`milestone-${index}-title`}>Milestone Title *</Label>
                        <Input
                          id={`milestone-${index}-title`}
                          value={milestone.title}
                          onChange={(e) => updateMilestone(index, { title: e.target.value })}
                          placeholder="e.g., Initial Draft Completion"
                          disabled={disabled}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`milestone-${index}-type`}>Type</Label>
                        <Select
                          value={milestone.milestone_type}
                          onValueChange={(value) => updateMilestone(index, { milestone_type: value as Milestone['milestone_type'] })}
                          disabled={disabled}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="deliverable">Deliverable</SelectItem>
                            <SelectItem value="time_based">Time-based</SelectItem>
                            <SelectItem value="payment_only">Payment Only</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <Label htmlFor={`milestone-${index}-description`}>Description</Label>
                      <Textarea
                        id={`milestone-${index}-description`}
                        value={milestone.description || ''}
                        onChange={(e) => updateMilestone(index, { description: e.target.value })}
                        placeholder="Describe what needs to be completed for this milestone"
                        rows={2}
                        disabled={disabled}
                      />
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor={`milestone-${index}-${usePercentages ? 'percentage' : 'amount'}`}>
                          {usePercentages ? 'Percentage *' : 'Amount (AUD) *'}
                        </Label>
                        <Input
                          id={`milestone-${index}-${usePercentages ? 'percentage' : 'amount'}`}
                          type="number"
                          min="0"
                          max={usePercentages ? "100" : undefined}
                          step={usePercentages ? "0.1" : "1"}
                          value={usePercentages ? milestone.percentage || 0 : milestone.amount}
                          onChange={(e) => {
                            const value = parseFloat(e.target.value) || 0;
                            if (usePercentages) {
                              updateMilestone(index, { percentage: value });
                            } else {
                              updateMilestone(index, { amount: value });
                            }
                          }}
                          disabled={disabled}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`milestone-${index}-due-date`}>Due Date</Label>
                        <Input
                          id={`milestone-${index}-due-date`}
                          type="date"
                          value={milestone.due_date || ''}
                          onChange={(e) => updateMilestone(index, { due_date: e.target.value })}
                          disabled={disabled}
                        />
                      </div>
                      <div className="flex items-end">
                        <Badge variant="outline">
                          ${milestone.amount.toLocaleString()} ({((milestone.percentage || 0)).toFixed(1)}%)
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeMilestone(index)}
                    disabled={disabled}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {milestones.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <p>No milestones defined yet.</p>
              <p className="text-sm">Add milestones to break down the payment schedule for this fixed-price project.</p>
            </div>
          )}

          {/* Actions */}
          {milestones.length > 0 && validationError && (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={balanceToTotal}
                disabled={disabled}
              >
                Auto-balance Last Milestone
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}