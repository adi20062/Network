import { createContext, useContext } from 'react';

export const BootContext = createContext({ isPreloading: false });

export function useIsPreloading() {
  const ctx = useContext(BootContext);
  return Boolean(ctx?.isPreloading);
}
