import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { appendRolePath, rolePrefixFromPath } from '../utils/rolePaths';

export default function useRolePath() {
  const { pathname } = useLocation();
  const prefix = rolePrefixFromPath(pathname);

  return useCallback((path = '') => appendRolePath(prefix, path), [prefix]);
}
