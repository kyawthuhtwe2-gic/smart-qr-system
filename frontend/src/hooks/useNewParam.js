import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

/** True when the page was opened with ?new=1 (a quick action) and the user may add. Clears the param so a refresh does not reopen it. */
export default function useNewParam(enabled) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [wanted] = useState(() => Boolean(searchParams.get('new') && enabled));

  useEffect(() => {
    if (searchParams.has('new')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return wanted;
}
