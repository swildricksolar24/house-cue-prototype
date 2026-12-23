import { useState } from 'react';
import { Chip } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { COMMON_KINDS, OTHER_KIND } from './_work-kinds';
import './_task-fields.css';

/**
 * Review change: which kinds of work show as chips: the ten most common, and any picked or suggested from the rest. More
 * shows them all, then Other (unless `other` is false). One you tap off stays in view, so it can be put back. Used by
 * Request Quotes, Add Project, Edit Project and Search Vendors.
 */
export function useKindChips(options: readonly string[], on: string[], other = true) {
  const [all, setAll] = useState(false);
  const [tapped, setTapped] = useState<string[]>([]);
  return {
    shown: [...options.filter((k) => k !== OTHER_KIND), ...(other ? [OTHER_KIND] : [])].filter((k) => all || COMMON_KINDS.includes(k) || on.includes(k) || tapped.includes(k)),
    /** Call when a chip is tapped */
    keep: (k: string) => setTapped((t) => (t.includes(k) ? t : [...t, k])),
    more: (
      <Chip size="small" aria-expanded={all} aria-label={all ? 'Show fewer kinds of work' : 'More kinds of work'} className="hc-task-detail-chip" onClick={() => (setAll(!all), all && setTapped([]))}>
        <Icon name={all ? 'minus' : 'plus'} size={16} />
        {all ? 'Show Less' : 'More'}
      </Chip>
    ),
  };
}
