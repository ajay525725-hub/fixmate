import type { ApplianceCategory, ServiceMode } from '../types/fixmate';

export interface PriceEstimate {
  inspectionFee: number;
  estimatedLabour: number;
  partsMin: number;
  partsMax: number;
  emergencyFee: number;
  estimatedTotalMin: number;
  estimatedTotalMax: number;
}

export function calculatePriceEstimate(
  appliance: ApplianceCategory,
  mode: ServiceMode
): PriceEstimate {
  const emergencyFee = mode === 'emergency' ? appliance.emergencySurcharge : 0;
  const base = appliance.inspectionFee + appliance.baseLabour + emergencyFee;

  return {
    inspectionFee: appliance.inspectionFee,
    estimatedLabour: appliance.baseLabour,
    partsMin: appliance.partsMin,
    partsMax: appliance.partsMax,
    emergencyFee,
    estimatedTotalMin: base + appliance.partsMin,
    estimatedTotalMax: base + appliance.partsMax,
  };
}
