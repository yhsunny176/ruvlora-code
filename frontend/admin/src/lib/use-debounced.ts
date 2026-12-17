import * as React from 'react';

/** `value` trimmed, updated only after it has stopped changing for `ms`. */
export function useDebounced(value: string, ms = 250): string {
  const [debounced, setDebounced] = React.useState(value.trim());
  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(value.trim()), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
