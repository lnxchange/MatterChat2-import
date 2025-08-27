import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, AlertCircle, DollarSign } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { JobExpense, ExpensePolicy, EXPENSE_CATEGORIES } from '@/types/domains/milestone.types';

interface ExpenseBuilderProps {
  expenses: JobExpense[];
  expensePolicy: ExpensePolicy;
  onChange: (expenses: JobExpense[]) => void;
  onPolicyChange: (policy: ExpensePolicy) => void;
  disabled?: boolean;
}

export function ExpenseBuilder({ expenses, expensePolicy, onChange, onPolicyChange, disabled = false }: ExpenseBuilderProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const totalEstimatedExpenses = expenses.reduce((sum, expense) => sum + expense.estimated_amount, 0);
  const requiredExpenses = expenses.filter(expense => expense.is_required);

  const addExpense = useCallback(() => {
    const newExpense: JobExpense = {
      expense_type: '',
      description: '',
      estimated_amount: 0,
      is_required: false,
      category: undefined
    };
    onChange([...expenses, newExpense]);
  }, [expenses, onChange]);

  const updateExpense = useCallback((index: number, updates: Partial<JobExpense>) => {
    const updated = [...expenses];
    updated[index] = { ...updated[index], ...updates };
    onChange(updated);
  }, [expenses, onChange]);

  const removeExpense = useCallback((index: number) => {
    const updated = expenses.filter((_, i) => i !== index);
    onChange(updated);
  }, [expenses, onChange]);

  const updatePolicy = useCallback((updates: Partial<ExpensePolicy>) => {
    onPolicyChange({ ...expensePolicy, ...updates });
  }, [expensePolicy, onPolicyChange]);

  const addPolicyCategory = useCallback((category: string) => {
    if (!expensePolicy.categories.includes(category)) {
      updatePolicy({
        categories: [...expensePolicy.categories, category]
      });
    }
  }, [expensePolicy.categories, updatePolicy]);

  const removePolicyCategory = useCallback((category: string) => {
    updatePolicy({
      categories: expensePolicy.categories.filter(c => c !== category)
    });
  }, [expensePolicy.categories, updatePolicy]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Project Expenses</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addExpense}
              disabled={disabled}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Expense
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
            <div className="text-center">
              <div className="text-sm text-muted-foreground">Total Estimated Expenses</div>
              <div className="font-semibold text-lg">
                <DollarSign className="inline h-4 w-4" />
                {totalEstimatedExpenses.toLocaleString()}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-muted-foreground">Required Upfront</div>
              <div className="font-semibold">
                {requiredExpenses.length} expense{requiredExpenses.length !== 1 ? 's' : ''}
              </div>
            </div>
          </div>

          {/* Expense Policy */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">Expense Policy</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                >
                  {showAdvanced ? 'Hide' : 'Show'} Advanced
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="approval-required">Require approval for all expenses</Label>
                <Switch
                  id="approval-required"
                  checked={expensePolicy.approval_required}
                  onCheckedChange={(checked) => updatePolicy({ approval_required: checked })}
                  disabled={disabled}
                />
              </div>

              {expensePolicy.approval_required && (
                <div>
                  <Label htmlFor="auto-approval-limit">Auto-approval limit (AUD)</Label>
                  <Input
                    id="auto-approval-limit"
                    type="number"
                    min="0"
                    value={expensePolicy.auto_approval_limit}
                    onChange={(e) => updatePolicy({ auto_approval_limit: parseFloat(e.target.value) || 0 })}
                    placeholder="500"
                    disabled={disabled}
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Expenses below this amount will be automatically approved
                  </p>
                </div>
              )}

              {showAdvanced && (
                <div>
                  <Label>Allowed expense categories</Label>
                  <div className="space-y-2">
                    <Select
                      onValueChange={addPolicyCategory}
                      disabled={disabled}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Add category" />
                      </SelectTrigger>
                      <SelectContent>
                        {EXPENSE_CATEGORIES.filter(cat => !expensePolicy.categories.includes(cat)).map((category) => (
                          <SelectItem key={category} value={category}>{category}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    <div className="flex flex-wrap gap-2">
                      {expensePolicy.categories.map((category) => (
                        <Badge key={category} variant="outline" className="gap-1">
                          {category}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-auto p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => removePolicyCategory(category)}
                            disabled={disabled}
                          >
                            ×
                          </Button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Expenses List */}
          {expenses.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No expenses defined yet.</p>
              <p className="text-sm">Add known upfront expenses that will be required for this project.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {expenses.map((expense, index) => (
                <Card key={index}>
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor={`expense-${index}-type`}>Expense Type *</Label>
                          <Input
                            id={`expense-${index}-type`}
                            value={expense.expense_type}
                            onChange={(e) => updateExpense(index, { expense_type: e.target.value })}
                            placeholder="e.g., Court Filing Fee"
                            disabled={disabled}
                          />
                        </div>
                        <div>
                          <Label htmlFor={`expense-${index}-category`}>Category</Label>
                          <Select
                            value={expense.category || ''}
                            onValueChange={(value) => updateExpense(index, { category: value })}
                            disabled={disabled}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent>
                              {EXPENSE_CATEGORIES.map((category) => (
                                <SelectItem key={category} value={category}>{category}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor={`expense-${index}-description`}>Description</Label>
                        <Textarea
                          id={`expense-${index}-description`}
                          value={expense.description}
                          onChange={(e) => updateExpense(index, { description: e.target.value })}
                          placeholder="Describe this expense and when it will be incurred"
                          rows={2}
                          disabled={disabled}
                        />
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor={`expense-${index}-amount`}>Estimated Amount (AUD) *</Label>
                          <Input
                            id={`expense-${index}-amount`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={expense.estimated_amount}
                            onChange={(e) => updateExpense(index, { estimated_amount: parseFloat(e.target.value) || 0 })}
                            disabled={disabled}
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Switch
                              id={`expense-${index}-required`}
                              checked={expense.is_required}
                              onCheckedChange={(checked) => updateExpense(index, { is_required: checked })}
                              disabled={disabled}
                            />
                            <Label htmlFor={`expense-${index}-required`}>Required upfront</Label>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeExpense(index)}
                            disabled={disabled}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Info Alert */}
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Upfront expenses</strong> will be included in the initial project cost. 
              <strong> Other expenses</strong> can be requested during project execution and will require approval based on your expense policy.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}