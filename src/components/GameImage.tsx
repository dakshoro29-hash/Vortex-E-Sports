import {useState} from 'react';
import {Gamepad2} from 'lucide-react';

interface GameImageProps {
  src: string;
  alt: string;
  title?: string;
  fallbackBg?: string;
  className?: string;
}

export function GameImage({
  src,
  alt,
  title,
  fallbackBg = 'from-stone-700 to-stone-900',
  className = 'w-full h-full object-cover',
}: GameImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br ${fallbackBg} text-white/90 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gamepad2 className="w-8 h-8 opacity-75" />
        {title && <span className="font-display text-sm font-semibold tracking-tight">{title}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
