import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { ProfileImage } from '@/components/ProfileImage';

interface ProfileImageDialogProps {
  src?: string | null;
  originalSrc?: string | null;
  alt?: string;
  fallbackText?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function ProfileImageDialog({ 
  src, 
  originalSrc,
  alt = 'Profile picture', 
  fallbackText,
  size = 'md',
  className 
}: ProfileImageDialogProps) {
  const displayImageInDialog = originalSrc || src;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <div>
          <ProfileImage
            src={src}
            alt={alt}
            fallbackText={fallbackText}
            size={size}
            className={className}
            onClick={() => {}}
          />
        </div>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <div className="flex items-center justify-center p-4">
          <img
            src={displayImageInDialog || undefined}
            alt={alt}
            className="max-w-full max-h-[70vh] object-contain rounded-lg"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}