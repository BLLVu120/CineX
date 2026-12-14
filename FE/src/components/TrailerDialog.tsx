import { Dialog } from './ui/Dialog';

interface TrailerDialogProps {
  open: boolean;
  onClose: () => void;
  embedUrl: string | null | undefined;
  title: string;
}

export function TrailerDialog({ open, onClose, embedUrl, title }: TrailerDialogProps) {
  return (
    <Dialog open={open && !!embedUrl} onClose={onClose} size="video" title={`Trailer · ${title}`}>
      <div className="-mx-6 -my-5 aspect-video bg-scrim">
        {open && embedUrl && (
          <iframe
            src={`${embedUrl}${embedUrl.includes('?') ? '&' : '?'}autoplay=1&rel=0`}
            title={`Trailer ${title}`}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
    </Dialog>
  );
}
