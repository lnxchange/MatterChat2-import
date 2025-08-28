
import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, X, Loader2 } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { useDashboardSearch } from "@/hooks/useDashboardSearch";
import { DashboardSearchResult } from "@/types/dashboard-search.types";

interface DashboardSearchProps {
  onResultSelect: (result: DashboardSearchResult) => void;
  className?: string;
}

const DashboardSearch = ({ onResultSelect, className = "" }: DashboardSearchProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const searchRef = useRef<HTMLDivElement>(null);
  
  const { 
    results, 
    isLoading, 
    searchMetadata, 
    performSearch 
  } = useDashboardSearch();

  // Execute search when debounced query changes
  useEffect(() => {
    if (debouncedSearchQuery.trim()) {
      performSearch(debouncedSearchQuery);
      setShowResults(true);
    } else {
      setShowResults(false);
    }
  }, [debouncedSearchQuery, performSearch]);

  // Close results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const clearSearch = () => {
    setSearchQuery("");
    setShowResults(false);
  };

  const handleResultClick = (result: DashboardSearchResult) => {
    onResultSelect(result);
    setShowResults(false);
    setSearchQuery("");
  };

  const getEntityTypeLabel = (type: DashboardSearchResult['type']) => {
    switch (type) {
      case 'invitation': return 'Invitation';
      case 'negotiation': return 'Negotiation';
      case 'posting': return 'My Posting';
      case 'matter': return 'Matter';
      default: return 'Unknown';
    }
  };

  const getEntityTypeColor = (type: DashboardSearchResult['type']) => {
    switch (type) {
      case 'invitation': return 'bg-blue-500/10 text-blue-700 border-blue-200';
      case 'negotiation': return 'bg-orange-500/10 text-orange-700 border-orange-200';
      case 'posting': return 'bg-green-500/10 text-green-700 border-green-200';
      case 'matter': return 'bg-purple-500/10 text-purple-700 border-purple-200';
      default: return 'bg-gray-500/10 text-gray-700 border-gray-200';
    }
  };

  return (
    <div ref={searchRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search negotiations, invitations, postings, matters..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 pr-10 w-full min-w-80 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
          onFocus={() => {
            if (debouncedSearchQuery.trim() && results.length > 0) {
              setShowResults(true);
            }
          }}
        />
        {isLoading && (
          <Loader2 className="absolute right-8 top-1/2 transform -translate-y-1/2 h-3 w-3 animate-spin text-muted-foreground" />
        )}
        {searchQuery && !isLoading && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
            onClick={clearSearch}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {/* Search Results Dropdown */}
      {showResults && (
        <Card className="absolute top-full left-0 right-0 mt-1 z-50 shadow-lg border max-h-96 overflow-y-auto">
          <CardContent className="p-0">
            {results.length === 0 && !isLoading ? (
              <div className="p-4 text-center text-muted-foreground">
                <p>No results found for "{debouncedSearchQuery}"</p>
                <p className="text-xs mt-1">
                  Searched across {searchMetadata?.tablesSearched.join(', ') || 'all data'}
                </p>
              </div>
            ) : (
              <>
                {/* Search Metadata */}
                {searchMetadata && (
                  <div className="px-3 py-2 border-b bg-muted/30">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {searchMetadata.totalResults} results in {searchMetadata.searchTime}ms
                      </span>
                      <div className="flex gap-1">
                        {searchMetadata.resultCounts.invitations > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {searchMetadata.resultCounts.invitations} invitations
                          </Badge>
                        )}
                        {searchMetadata.resultCounts.negotiations > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {searchMetadata.resultCounts.negotiations} negotiations
                          </Badge>
                        )}
                        {searchMetadata.resultCounts.postings > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {searchMetadata.resultCounts.postings} postings
                          </Badge>
                        )}
                        {searchMetadata.resultCounts.matters > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {searchMetadata.resultCounts.matters} matters
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Search Results */}
                <div className="max-h-80 overflow-y-auto">
                  {results.map((result) => (
                    <div
                      key={`${result.type}-${result.id}`}
                      className="p-3 hover:bg-muted/50 cursor-pointer border-b last:border-b-0 transition-colors"
                      onClick={() => handleResultClick(result)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${getEntityTypeColor(result.type)}`}
                            >
                              {getEntityTypeLabel(result.type)}
                            </Badge>
                            {result.urgency && (
                              <Badge variant="destructive" className="text-xs">
                                {result.urgency}
                              </Badge>
                            )}
                          </div>
                          <h4 className="font-medium text-sm line-clamp-1 mb-1">
                            {result.title}
                          </h4>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {result.context}
                          </p>
                          {result.matchedFields && result.matchedFields.length > 0 && (
                            <div className="flex gap-1 mt-1">
                              {result.matchedFields.slice(0, 3).map((field) => (
                                <Badge key={field} variant="secondary" className="text-xs">
                                  {field}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Score: {result.relevanceScore.toFixed(1)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {results.length >= 10 && (
                  <div className="p-2 text-center border-t bg-muted/30">
                    <p className="text-xs text-muted-foreground">
                      Showing top 10 results. Refine your search for more specific results.
                    </p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DashboardSearch;
