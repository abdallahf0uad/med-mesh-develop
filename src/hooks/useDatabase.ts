import { useDatabase as useDatabaseContext } from '../context/DatabaseContext';

/**
 * Screens use this hook to reach the repositories created by DatabaseProvider.
 *
 * The repositories themselves are memoised by the provider, so this hook never
 * allocates new instances during a render. It returns `null` until the
 * database has finished initialising, matching the previous behaviour.
 */
export const useDatabase = () => {
  const context = useDatabaseContext();

  return {
    ...context,
    repositories: context.isInitialized ? context.repositories : null,
  };
};
