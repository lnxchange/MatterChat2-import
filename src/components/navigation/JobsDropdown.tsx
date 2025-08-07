import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Search, Plus, ChevronDown } from "lucide-react";

interface JobsDropdownProps {
  isActive: boolean;
}

export function JobsDropdown({ isActive }: JobsDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant={isActive ? "default" : "ghost"}
          size="sm"
          className="flex items-center gap-1"
        >
          Jobs
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48 bg-card z-50">
        <DropdownMenuItem asChild>
          <Link to="/jobs" className="flex items-center gap-2 w-full">
            <Search className="h-4 w-4" />
            Browse Jobs
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/post-job" className="flex items-center gap-2 w-full">
            <Plus className="h-4 w-4" />
            Post Job
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}