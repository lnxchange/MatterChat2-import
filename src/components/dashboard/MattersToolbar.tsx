import React from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Filter, SortAsc, RefreshCw, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface MattersToolbarProps {
  sortBy: string;
  onSortChange: (value: string) => void;
  filterBy: string;
  onFilterChange: (value: string) => void;
  onRefresh: () => void;
  count: number;
}

export function MattersToolbar({ 
  sortBy, 
  onSortChange, 
  filterBy, 
  onFilterChange, 
  onRefresh,
  count 
}: MattersToolbarProps) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between py-3 border-b">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={filterBy} onValueChange={onFilterChange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="on_hold">On Hold</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div className="flex items-center gap-2">
          <SortAsc className="h-4 w-4 text-muted-foreground" />
          <Select value={sortBy} onValueChange={onSortChange}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="start_date">Start Date</SelectItem>
              <SelectItem value="title">Job Title</SelectItem>
              <SelectItem value="status">Status</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">
          {count} matter{count !== 1 ? 's' : ''}
        </span>
        <Button variant="ghost" size="sm" onClick={onRefresh}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button size="sm" onClick={() => navigate('/jobs')}>
          <Plus className="h-4 w-4 mr-1" />
          Browse Jobs
        </Button>
      </div>
    </div>
  );
}