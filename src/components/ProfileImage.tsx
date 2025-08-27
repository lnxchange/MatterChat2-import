import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProfileImageProps {
  src?: string | null;
  alt?: string;
  fallbackText?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  onClick?: () => void;
}

const sizeClasses = {
  sm: 'h-12 w-12', // 48px
  md: 'h-20 w-20', // 80px  
  lg: 'h-32 w-32', // 128px
  xl: 'h-40 w-40', // 160px
};

export function ProfileImage({ 
  src, 
  alt = 'Profile picture', 
  fallbackText,
  size = 'md',
  className,
  onClick 
}: ProfileImageProps) {
  const initials = fallbackText 
    ? fallbackText.split(' ').map(name => name[0]).join('').toUpperCase().slice(0, 2)
    : '';

  return (
    <Avatar 
      className={cn(
        sizeClasses[size],
        onClick && 'cursor-pointer hover:scale-105 transition-transform',
        className
      )}
      onClick={onClick}
    >
      <AvatarImage 
        src={src || undefined} 
        alt={alt}
        className="object-cover"
      />
      <AvatarFallback className="bg-primary/10">
        {initials || <User className="h-1/2 w-1/2" />}
      </AvatarFallback>
    </Avatar>
  );
}