import { formatDate } from '@obnovimo/shared';

/** The official call for reports of damage, and whether there is still time. */
export function useOfficialReport() {
  const { officialReport } = useAppConfig();
  // The whole last day counts. In February the clock in Serbia is one hour ahead of UTC.
  const end = Date.parse(`${officialReport.deadline}T23:59:59+01:00`);
  return {
    report: officialReport,
    deadline: formatDate(`${officialReport.deadline}T12:00:00Z`),
    isOpen: Date.now() <= end,
  };
}
