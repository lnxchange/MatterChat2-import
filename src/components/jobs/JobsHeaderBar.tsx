import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Search, Filter, X, SortAsc, SortDesc } from "lucide-react";
import { JobSearchCriteria, JobStatus } from "@/types/domains";

interface JobsHeaderBarProps {
  criteria: JobSearchCriteria;
  onSearch: (query: string) => void;
  onPracticeAreaChange: (area: string) => void;
  onUrgencyChange: (urgency: string) => void;
  onStatusChange: (status: JobStatus, checked: boolean) => void;
  onSortChange: (sortBy: string, sortOrder: "asc" | "desc") => void;
  onResetFilters: () => void;
  practiceAreas: string[];
  jobsCount: number;
  loading: boolean;
}

export function JobsHeaderBar({
  criteria,
  onSearch,
  onPracticeAreaChange,
  onUrgencyChange,
  onStatusChange,
  onSortChange,
  onResetFilters,
  practiceAreas,
  jobsCount,
  loading
}: JobsHeaderBarProps) {
  const [sortBy, setSortBy] = useState("posted_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const handleSort = (field: string) => {
    const newOrder = sortBy === field && sortOrder === "desc" ? "asc" : "desc";
    setSortBy(field);
    setSortOrder(newOrder);
    onSortChange(field, newOrder);
  };

  // Helper to check urgency level value safely
  const getUrgencyValue = () => {
    const urgency = criteria.urgency_level?.[0];
    return urgency || "all";
  };

  const activeFiltersCount = [
    criteria.practice_area && criteria.practice_area !== "all" ? 1 : 0,
    getUrgencyValue() !== "all" ? 1 : 0,
    (criteria.status?.length || 1) > 1 ? 1 : 0, // More than just "posted"
  ].reduce((sum, count) => sum + count, 0);

  const handleStatusChange = (status: JobStatus, checked: boolean) => {
    onStatusChange(status, checked);
  };

  return (
    <header className="sticky top-16 z-40 bg-background border-b shadow-sm">
      <div className="px-6 py-2">
        {/* Single Compact Row */}
        <div className="flex items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search jobs..."
              value={criteria.query || ""}
              onChange={(e) => onSearch(e.target.value)}
              className="pl-10 pr-4 h-9"
            />
          </div>

          {/* Filters Popover */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-9">
                <Filter className="h-4 w-4 mr-2" />
                Filters
                {activeFiltersCount > 0 && (
                  <Badge variant="secondary" className="ml-2 px-1.5 py-0.5 text-xs">
                    {activeFiltersCount}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="start">
              <div className="space-y-4">
                <div className="font-medium text-sm">Filter Jobs</div>
                
                {/* Practice Area */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Practice Area</label>
                  <Select 
                    value={criteria.practice_area || "all"} 
                    onValueChange={onPracticeAreaChange}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Practice Area" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Practice Areas</SelectItem>
                      {practiceAreas.map(area => (
                        <SelectItem key={area} value={area}>{area}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Urgency Level */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Urgency</label>
                  <Select 
                    value={getUrgencyValue()} 
                    onValueChange={onUrgencyChange}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Urgency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Urgency</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Status Checkboxes */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Additional Status</label>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="in-progress"
                        checked={criteria.status?.includes("in_progress") || false}
                        onCheckedChange={(checked) => handleStatusChange("in_progress", !!checked)}
                      />
                      <label htmlFor="in-progress" className="text-sm cursor-pointer">
                        In Progress
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="completed"
                        checked={criteria.status?.includes("completed") || false}
                        onCheckedChange={(checked) => handleStatusChange("completed", !!checked)}
                      />
                      <label htmlFor="completed" className="text-sm cursor-pointer">
                        Completed
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="cancelled"
                        checked={criteria.status?.includes("cancelled") || false}
                        onCheckedChange={(checked) => handleStatusChange("cancelled", !!checked)}
                      />
                      <label htmlFor="cancelled" className="text-sm cursor-pointer">
                        Cancelled
                      </label>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Active jobs (Posted) are always included
                  </p>
                </div>

                {/* Reset Filters */}
                {activeFiltersCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onResetFilters}
                    className="w-full"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Reset All Filters
                  </Button>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* Sort Controls */}
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSort("posted_date")}
              className={`h-9 ${sortBy === "posted_date" ? "bg-muted" : ""}`}
            >
              Date
              {sortBy === "posted_date" && (
                sortOrder === "desc" ? <SortDesc className="h-3 w-3 ml-1" /> : <SortAsc className="h-3 w-3 ml-1" />
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSort("urgency_level")}
              className={`h-9 ${sortBy === "urgency_level" ? "bg-muted" : ""}`}
            >
              Urgency
              {sortBy === "urgency_level" && (
                sortOrder === "desc" ? <SortDesc className="h-3 w-3 ml-1" /> : <SortAsc className="h-3 w-3 ml-1" />
              )}
            </Button>
          </div>

          {/* Results Count */}
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {loading ? "Loading..." : `${jobsCount} jobs`}
          </div>
        </div>

        {/* Active Filter Chips - Single Scrollable Row */}
        {activeFiltersCount > 0 && (
          <div className="flex items-center gap-2 mt-2 pt-2 border-t overflow-x-auto">
            <span className="text-xs text-muted-foreground shrink-0">Filters:</span>
            <div className="flex items-center gap-2 min-w-0">
              {criteria.practice_area && criteria.practice_area !== "all" && (
                <Badge variant="secondary" className="text-xs shrink-0">
                  {criteria.practice_area}
                  <button
                    onClick={() => onPracticeAreaChange("all")}
                    className="ml-1 hover:bg-muted-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-2 w-2" />
                  </button>
                </Badge>
              )}
              {getUrgencyValue() !== "all" && (
                <Badge variant="secondary" className="text-xs shrink-0">
                  {getUrgencyValue()} urgency
                  <button
                    onClick={() => onUrgencyChange("all")}
                    className="ml-1 hover:bg-muted-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-2 w-2" />
                  </button>
                </Badge>
              )}
              {(criteria.status?.length || 1) > 1 && (
                <Badge variant="secondary" className="text-xs shrink-0">
                  +{(criteria.status?.length || 1) - 1} status
                  <button
                    onClick={() => {
                      handleStatusChange("in_progress", false);
                      handleStatusChange("completed", false);
                      handleStatusChange("cancelled", false);
                    }}
                    className="ml-1 hover:bg-muted-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-2 w-2" />
                  </button>
                </Badge>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}