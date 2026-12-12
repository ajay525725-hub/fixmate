import type {
  ApplianceCategory,
  HistoricalServiceRecord,
  MaintenanceAlert,
} from '../types/fixmate';

function monthsBetween(fromIsoDate: string, toDate: Date): number {
  const past = new Date(`${fromIsoDate}T00:00:00`);
  if (Number.isNaN(past.getTime())) {
    return 0;
  }
  const yearDiff = toDate.getFullYear() - past.getFullYear();
  const monthDiff = toDate.getMonth() - past.getMonth();
  const dayAdjustment = toDate.getDate() >= past.getDate() ? 0 : -1;
  return Math.max(0, yearDiff * 12 + monthDiff + dayAdjustment);
}

/**
 * Rule-based predictive maintenance (no AI diagnosis):
 * compares each appliance's most recent service date against its configured maintenance interval.
 */
export function computeMaintenanceAlerts(
  history: readonly HistoricalServiceRecord[],
  appliances: readonly ApplianceCategory[],
  referenceDate: Date = new Date()
): MaintenanceAlert[] {
  const latestByAppliance = new Map<string, HistoricalServiceRecord>();

  for (const record of history) {
    const existing = latestByAppliance.get(record.applianceId);
    if (!existing || record.serviceDate > existing.serviceDate) {
      latestByAppliance.set(record.applianceId, record);
    }
  }

  const alerts: MaintenanceAlert[] = [];

  for (const [applianceId, latest] of latestByAppliance.entries()) {
    const category = appliances.find((a) => a.id === applianceId);
    if (!category) continue;

    const elapsed = monthsBetween(latest.serviceDate, referenceDate);
    const interval = category.maintenanceIntervalMonths;

    // Trigger when within 1 month of interval or already overdue
    if (elapsed >= interval - 1) {
      const overdue = elapsed >= interval;
      alerts.push({
        id: `maint-${applianceId}`,
        applianceId: category.id,
        applianceName: category.name,
        lastServicedDate: latest.serviceDate,
        monthsElapsed: elapsed,
        recommendedIntervalMonths: interval,
        urgency: overdue ? 'overdue' : 'due_soon',
        message: `Your ${category.name} was last serviced ${elapsed} months ago (recommended every ${interval} months). Would you like to schedule preventive maintenance?`,
      });
    }
  }

  return alerts.sort((a, b) => b.monthsElapsed - a.monthsElapsed);
}
