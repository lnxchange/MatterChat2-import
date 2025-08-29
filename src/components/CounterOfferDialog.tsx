import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CounterOfferData {
  payment_type: "hourly" | "fixed_price";
  proposed_rate: string;
  fixed_price_amount: string;
  estimated_hours: string;
  proposed_start_date: string;
  estimated_delivery_date: string;
  payment_terms: string;
  counter_terms: string;
  special_requirements: string;
}

interface CounterOfferDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CounterOfferData) => Promise<void>;
  recipientName: string;
  initialData: CounterOfferData;
  isSubmitting: boolean;
}

const CounterOfferDialog = ({ 
  isOpen, 
  onClose, 
  onSubmit, 
  recipientName, 
  initialData, 
  isSubmitting 
}: CounterOfferDialogProps) => {
  const [counterOfferData, setCounterOfferData] = useState<CounterOfferData>(initialData);

  const handleSubmit = async () => {
    await onSubmit(counterOfferData);
    onClose();
  };

  const updateData = (field: keyof CounterOfferData, value: string) => {
    setCounterOfferData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Counter Offer for {recipientName}</DialogTitle>
          <DialogDescription>
            Submit a counter offer with your preferred terms and conditions
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          <div>
            <Label htmlFor="payment_type">Payment Type *</Label>
            <Select 
              value={counterOfferData.payment_type} 
              onValueChange={(value) => updateData("payment_type", value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly Rate</SelectItem>
                <SelectItem value="fixed_price">Fixed Price</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {counterOfferData.payment_type === "hourly" ? (
              <div>
                <Label htmlFor="proposed_rate">Proposed Rate ($/hour) *</Label>
                <Input
                  id="proposed_rate"
                  type="number"
                  step="0.01"
                  value={counterOfferData.proposed_rate}
                  onChange={(e) => updateData("proposed_rate", e.target.value)}
                  placeholder="250.00"
                />
              </div>
            ) : (
              <div>
                <Label htmlFor="fixed_price_amount">Fixed Price Amount ($) *</Label>
                <Input
                  id="fixed_price_amount"
                  type="number"
                  step="0.01"
                  value={counterOfferData.fixed_price_amount}
                  onChange={(e) => updateData("fixed_price_amount", e.target.value)}
                  placeholder="10000.00"
                />
              </div>
            )}
            
            <div>
              <Label htmlFor="estimated_hours">
                {counterOfferData.payment_type === "hourly" ? "Estimated Hours *" : "Estimated Hours"}
              </Label>
              <Input
                id="estimated_hours"
                type="number"
                value={counterOfferData.estimated_hours}
                onChange={(e) => updateData("estimated_hours", e.target.value)}
                placeholder="40"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="payment_terms">Payment Terms</Label>
            <Select 
              value={counterOfferData.payment_terms} 
              onValueChange={(value) => updateData("payment_terms", value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Net 7">Net 7</SelectItem>
                <SelectItem value="Net 14">Net 14</SelectItem>
                <SelectItem value="Net 30">Net 30</SelectItem>
                <SelectItem value="Net 60">Net 60</SelectItem>
                <SelectItem value="Net 90">Net 90</SelectItem>
                <SelectItem value="Due on delivery">Due on delivery</SelectItem>
                <SelectItem value="50% Upfront">50% Upfront</SelectItem>
                <SelectItem value="100% Upfront">100% Upfront</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="proposed_start_date">Proposed Start Date</Label>
              <Input
                id="proposed_start_date"
                type="date"
                value={counterOfferData.proposed_start_date}
                onChange={(e) => updateData("proposed_start_date", e.target.value)}
              />
            </div>
            
            <div>
              <Label htmlFor="estimated_delivery_date">Estimated Delivery Date</Label>
              <Input
                id="estimated_delivery_date"
                type="date"
                value={counterOfferData.estimated_delivery_date}
                onChange={(e) => updateData("estimated_delivery_date", e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="counter_terms">Counter Terms & Conditions</Label>
            <Textarea
              id="counter_terms"
              value={counterOfferData.counter_terms}
              onChange={(e) => updateData("counter_terms", e.target.value)}
              placeholder="Explain your counter terms and any modifications..."
              className="min-h-[100px]"
            />
          </div>

          <div>
            <Label htmlFor="special_requirements">Special Requirements</Label>
            <Textarea
              id="special_requirements"
              value={counterOfferData.special_requirements}
              onChange={(e) => updateData("special_requirements", e.target.value)}
              placeholder="Any special requirements or clarifications..."
              className="min-h-[100px]"
            />
          </div>

          <div className="flex justify-end gap-4">
            <Button
              variant="outline"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting..." : "Submit Counter Offer"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CounterOfferDialog;