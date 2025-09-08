import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { MessageThread } from "@/services/messageService";

interface MessageSearchProps {
  onSearch: (query: string) => Promise<MessageThread[]>;
  onResults: (results: MessageThread[]) => void;
  placeholder?: string;
}

const MessageSearch = ({
  onSearch,
  onResults,
  placeholder = "Search messages, members, subjects..."
}: MessageSearchProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const handleSearch = useCallback(async (query: string) => {
    const results = await onSearch(query);
    onResults(results);
  }, [onSearch, onResults]);

  // Execute search when debounced query changes
  useEffect(() => {
    handleSearch(debouncedSearchQuery);
  }, [debouncedSearchQuery, handleSearch]);

  const clearSearch = () => {
    setSearchQuery("");
    onResults([]);
  };

  return (
    <div className="relative animate-fade-in">
      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors" />
      <Input
        placeholder={placeholder}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="pl-10 pr-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
      />
      {searchQuery && (
        <Button
          variant="ghost"
          size="sm"
          className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover-scale"
          onClick={clearSearch}
        >
          <X className="h-3 w-3" />
        </Button>
      )}
    </div>
  );
};

export default MessageSearch;