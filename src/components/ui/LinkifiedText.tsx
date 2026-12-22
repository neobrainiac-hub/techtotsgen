import { Fragment } from 'react';
import { sanitizeExternalHttpUrl } from '../../services/socialService';

// Capturing group keeps the URLs at the odd indexes of String.split().
const URL_PATTERN = /(https?:\/\/[^\s<>"']+)/gi;

interface LinkifiedTextProps {
  text: string;
  className?: string;
}

/** Renders message text, turning http(s) links into safe clickable anchors. */
export function LinkifiedText({ text, className = '' }: LinkifiedTextProps) {
  const parts = text.split(URL_PATTERN);
  return (
    <p className={className}>
      {parts.map((part, index) => {
        if (index % 2 === 1) {
          const href = sanitizeExternalHttpUrl(part);
          if (href) {
            return (
              <a
                key={index}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline break-all hover:opacity-90"
              >
                {part}
              </a>
            );
          }
        }
        return <Fragment key={index}>{part}</Fragment>;
      })}
    </p>
  );
}
