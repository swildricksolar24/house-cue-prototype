import type { ElementType, HTMLAttributes } from 'react';
import './Card.css';

export type CardProps = HTMLAttributes<HTMLElement> & {
  /** Element to render (default section) */
  as?: 'section' | 'div' | 'article' | 'li' | 'aside';
  /** Inside padding: medium 16px (default) or large 24px (dashboard and page cards on web) */
  padding?: 'medium' | 'large';
  /** Space between the card's children, as a --hc-space step: 0, 1 (4px), 2 (8px, default), 3 (12px) or 4 (16px) */
  gap?: 0 | 1 | 2 | 3 | 4;
};

/**
 * HC/Card — the plain content card: card fill, 1px hairline border, 12px radius, children stacked.
 * No Figma component yet: built from the cards the screens drew (Figma "card": card fill, 1px border, radius 12,
 * padding 16, gap 8; dashboard cards pad 24).
 */
export function Card({ as = 'section', padding = 'medium', gap = 2, className, ...props }: CardProps) {
  const Tag = as as ElementType;
  return (
    <Tag
      {...props}
      className={['hc-card', padding === 'large' && 'hc-card--large', gap !== 2 && `hc-card--gap-${gap}`, className].filter(Boolean).join(' ')}
    />
  );
}
