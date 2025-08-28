import { useState } from "react";
import { Search, Filter, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

interface MembersHeaderBarProps {
  searchTerm: string;
  onSearchChange: (term: string) => void;
  practiceAreaFilter: string;
  onPracticeAreaChange: (area: string) => void;
  collaborationFilter: string;
  onCollaborationChange: (type: string) => void;
  verificationFilter: string;
  onVerificationChange: (status: string) => void;
  practiceAreas: string[];
  membersCount: number;
  loading: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  onSortChange: (field: string, order: 'asc' | 'desc') => void;
}

export function MembersHeaderBar({
  searchTerm,
  onSearchChange,
  practiceAreaFilter,
  onPracticeAreaChange,
  collaborationFilter,
  onCollaborationChange,
  verificationFilter,
  onVerificationChange,
  practiceAreas,
  membersCount,
  loading,
  sortBy,
  sortOrder,
  onSortChange,
}: MembersHeaderBarProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      onSortChange(field, sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      onSortChange(field, 'asc');
    }
  };

  const clearFilter = (filterType: string) => {
    switch (filterType) {
      case 'practiceArea':
        onPracticeAreaChange('');
        break;
      case 'collaboration':
        onCollaborationChange('');
        break;
      case 'verification':
        onVerificationChange('');
        break;
    }
  };

  const activeFiltersCount = [
    practiceAreaFilter,
    collaborationFilter,
    verificationFilter,
  ].filter(filter => filter && filter !== 'all').length;

  return (
    <header className="sticky top-16 z-40 bg-background border-b shadow-sm">
      <div className="px-6 py-2">
        {/* Single Compact Row */}
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search members, practice areas, specializations..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10 h-9"
            />
          </div>

          {/* Filters Popover */}
          <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-9">
                <Filter className="h-4 w-4 mr-2" />
                Filters
                {activeFiltersCount > 0 && (
                  <Badge variant="secondary" className="ml-2 h-5 w-5 rounded-full p-0 text-xs">
                    {activeFiltersCount}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Filter Members</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFiltersOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Practice Area</label>
                    <Select value={practiceAreaFilter} onValueChange={onPracticeAreaChange}>
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="All areas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All Areas</SelectItem>
                        {practiceAreas.map(area => (
                          <SelectItem key={area} value={area}>{area}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-2 block">Collaboration Interest</label>
                    <Select value={collaborationFilter} onValueChange={onCollaborationChange}>
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="All types" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All Types</SelectItem>
                        <SelectItem value="instructing">Instructing</SelectItem>
                        <SelectItem value="picking_up_work">Available</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-2 block">Verification Status</label>
                    <Select value={verificationFilter} onValueChange={onVerificationChange}>
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All Statuses</SelectItem>
                        <SelectItem value="verified">Verified</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="unverified">Unverified</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Sort Options */}
          <div className="flex items-center gap-1">
            <Button
              variant={sortBy === 'name' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleSort('name')}
              className="h-9"
            >
              Name
              {sortBy === 'name' && (
                <ChevronDown className={`h-3 w-3 ml-1 transition-transform ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
              )}
            </Button>
            <Button
              variant={sortBy === 'rating' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleSort('rating')}
              className="h-9"
            >
              Rating
              {sortBy === 'rating' && (
                <ChevronDown className={`h-3 w-3 ml-1 transition-transform ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
              )}
            </Button>
          </div>

          {/* Results Count */}
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {loading ? "Loading..." : `${membersCount} member${membersCount !== 1 ? 's' : ''}`}
          </div>
        </div>

        {/* Active Filters Row */}
        {activeFiltersCount > 0 && (
          <div className="flex items-center gap-2 mt-2 pt-2 border-t">
            <span className="text-xs text-muted-foreground">Active filters:</span>
            {practiceAreaFilter && practiceAreaFilter !== 'all' && (
              <Badge variant="secondary" className="text-xs">
                {practiceAreaFilter}
                <button onClick={() => clearFilter('practiceArea')} className="ml-1 hover:bg-muted-foreground/20 rounded-full">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {collaborationFilter && collaborationFilter !== 'all' && (
              <Badge variant="secondary" className="text-xs">
                {collaborationFilter === 'instructing' ? 'Instructing' : 
                 collaborationFilter === 'picking_up_work' ? 'Available' : 'Both'}
                <button onClick={() => clearFilter('collaboration')} className="ml-1 hover:bg-muted-foreground/20 rounded-full">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {verificationFilter && verificationFilter !== 'all' && (
              <Badge variant="secondary" className="text-xs">
                {verificationFilter}
                <button onClick={() => clearFilter('verification')} className="ml-1 hover:bg-muted-foreground/20 rounded-full">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
          </div>
        )}
      </div>
    </header>
  );
}