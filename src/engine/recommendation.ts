import { calculateAreaDistanceKm } from '../data/seed.ts';
import type {
  ApplianceCategory,
  ApplianceId,
  RankedTechnician,
  RankingWeights,
  ServiceBooking,
  ServiceMode,
  TechnicianProfile,
} from '../types/fixmate';

export interface RecommendationQuery {
  applianceId: ApplianceId;
  customerArea: string;
  searchRadiusKm: number;
  serviceMode: ServiceMode;
  preferredSlot: string;
  weights: RankingWeights;
  appliance?: ApplianceCategory;
}

const FACTOR_LABELS: Record<keyof RankingWeights, string> = {
  price: 'Service Cost',
  rating: 'Customer Rating',
  distance: 'Distance',
  experience: 'Experience',
  expertise: 'Appliance Expertise',
  availability: 'Availability',
  completedJobs: 'Completed Jobs',
  successRate: 'Success Rate',
  responseTime: 'Response Time',
};

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeWeights(weights: RankingWeights): Record<keyof RankingWeights, number> {
  const keys = Object.keys(weights) as (keyof RankingWeights)[];
  const total = keys.reduce((sum, key) => sum + Math.max(0, weights[key]), 0);
  const result = {} as Record<keyof RankingWeights, number>;

  if (total <= 0) {
    const even = 1 / keys.length;
    for (const key of keys) {
      result[key] = even;
    }
    return result;
  }

  for (const key of keys) {
    result[key] = Math.max(0, weights[key]) / total;
  }
  return result;
}

export function rankTechnicians(
  technicians: readonly TechnicianProfile[],
  query: RecommendationQuery
): RankedTechnician[] {
  const emergencyMultiplier = query.serviceMode === 'emergency' ? 1.15 : 1;

  const candidates = technicians
    .filter((tech) => tech.verificationStatus === 'verified')
    .filter((tech) => tech.appliances.includes(query.applianceId))
    .map((tech, idx) => {
      const distanceKm = calculateAreaDistanceKm(query.customerArea, tech.area, idx * 0.35);
      const estimatedQuote = Math.round(
        (tech.baseVisitPrice + (query.appliance ? query.appliance.inspectionFee * 0.4 : 0)) *
          emergencyMultiplier
      );
      return { tech, distanceKm, estimatedQuote };
    })
    .filter(
      ({ tech, distanceKm }) =>
        distanceKm <= query.searchRadiusKm || tech.serviceAreas.includes(query.customerArea)
    );

  if (candidates.length === 0) {
    return [];
  }

  // Emergency mode boosts availability and distance automatically on top of admin weights
  const effectiveWeightsInput: RankingWeights =
    query.serviceMode === 'emergency'
      ? {
          ...query.weights,
          availability: query.weights.availability * 1.6,
          distance: query.weights.distance * 1.5,
          responseTime: query.weights.responseTime * 1.4,
        }
      : query.weights;

  const normWeights = normalizeWeights(effectiveWeightsInput);

  const quotes = candidates.map((c) => c.estimatedQuote);
  const minQuote = Math.min(...quotes);
  const maxQuote = Math.max(...quotes);

  const ranked: RankedTechnician[] = candidates.map(({ tech, distanceKm, estimatedQuote }) => {
    const priceScore =
      maxQuote === minQuote
        ? 90
        : clamp(100 - ((estimatedQuote - minQuote) / (maxQuote - minQuote)) * 65);

    const ratingScore = clamp(((tech.rating - 3.5) / 1.5) * 100);
    const distanceScore = clamp(100 - (distanceKm / Math.max(query.searchRadiusKm, 1)) * 80);
    const experienceScore = clamp((tech.experienceYears / 10) * 100);
    const expertiseScore = clamp(tech.expertiseByAppliance[query.applianceId] ?? 78);

    let availabilityScore: number;
    if (query.serviceMode === 'emergency') {
      availabilityScore = clamp(100 - (tech.availabilityMinutes / 120) * 75);
    } else {
      const hasSlot = tech.availableSlots.includes(query.preferredSlot);
      availabilityScore = hasSlot
        ? clamp(100 - (tech.availabilityMinutes / 180) * 15)
        : clamp(55 - (tech.availabilityMinutes / 180) * 20);
    }

    const jobsScore = clamp((tech.completedJobs / 600) * 100);
    const successScore = clamp(((tech.successRate - 75) / 25) * 100);
    const responseScore = clamp(100 - ((tech.responseMinutes - 4) / 26) * 80);

    const scores: Record<keyof RankingWeights, number> = {
      price: priceScore,
      rating: ratingScore,
      distance: distanceScore,
      experience: experienceScore,
      expertise: expertiseScore,
      availability: availabilityScore,
      completedJobs: jobsScore,
      successRate: successScore,
      responseTime: responseScore,
    };

    const weightedTotal = (Object.keys(scores) as (keyof RankingWeights)[]).reduce(
      (sum, key) => sum + scores[key] * normWeights[key],
      0
    );

    const matchScore = Math.round(clamp(weightedTotal, 50, 99));

    const availabilityText =
      tech.availabilityMinutes === 0
        ? 'Now'
        : tech.availabilityMinutes < 60
          ? `${tech.availabilityMinutes} min`
          : `${Math.round(tech.availabilityMinutes / 60)} hrs`;

    const breakdown: RankedTechnician['breakdown'] = [
      {
        factor: 'price',
        label: FACTOR_LABELS.price,
        rawValue: `₹${estimatedQuote}`,
        normalizedScore: Math.round(priceScore),
        weightPercent: Math.round(normWeights.price * 100),
      },
      {
        factor: 'rating',
        label: FACTOR_LABELS.rating,
        rawValue: `${tech.rating.toFixed(1)} ★`,
        normalizedScore: Math.round(ratingScore),
        weightPercent: Math.round(normWeights.rating * 100),
      },
      {
        factor: 'distance',
        label: FACTOR_LABELS.distance,
        rawValue: `${distanceKm} km`,
        normalizedScore: Math.round(distanceScore),
        weightPercent: Math.round(normWeights.distance * 100),
      },
      {
        factor: 'experience',
        label: FACTOR_LABELS.experience,
        rawValue: `${tech.experienceYears} yrs`,
        normalizedScore: Math.round(experienceScore),
        weightPercent: Math.round(normWeights.experience * 100),
      },
      {
        factor: 'expertise',
        label: FACTOR_LABELS.expertise,
        rawValue: `${Math.round(expertiseScore)}%`,
        normalizedScore: Math.round(expertiseScore),
        weightPercent: Math.round(normWeights.expertise * 100),
      },
      {
        factor: 'availability',
        label: FACTOR_LABELS.availability,
        rawValue: availabilityText,
        normalizedScore: Math.round(availabilityScore),
        weightPercent: Math.round(normWeights.availability * 100),
      },
      {
        factor: 'completedJobs',
        label: FACTOR_LABELS.completedJobs,
        rawValue: `${tech.completedJobs} jobs`,
        normalizedScore: Math.round(jobsScore),
        weightPercent: Math.round(normWeights.completedJobs * 100),
      },
      {
        factor: 'successRate',
        label: FACTOR_LABELS.successRate,
        rawValue: `${tech.successRate}%`,
        normalizedScore: Math.round(successScore),
        weightPercent: Math.round(normWeights.successRate * 100),
      },
      {
        factor: 'responseTime',
        label: FACTOR_LABELS.responseTime,
        rawValue: `${tech.responseMinutes} min`,
        normalizedScore: Math.round(responseScore),
        weightPercent: Math.round(normWeights.responseTime * 100),
      },
    ];

    const topFactors = [...breakdown]
      .sort((a, b) => b.normalizedScore * b.weightPercent - a.normalizedScore * a.weightPercent)
      .slice(0, 3)
      .map((f) => `${f.label.toLowerCase()} (${f.rawValue})`);

    const recommendationReason = `Strongest balance in ${topFactors.join(', ')}.`;

    return {
      technician: tech,
      distanceKm,
      estimatedQuote,
      matchScore,
      breakdown,
      recommendationReason,
    };
  });

  return ranked.sort((a, b) => b.matchScore - a.matchScore);
}

export function getBookingTotalAmount(booking: ServiceBooking): number {
  if (booking.sparePartUpdate && booking.sparePartUpdate.status === 'approved') {
    return (
      booking.sparePartUpdate.partCost +
      booking.sparePartUpdate.labourCost +
      booking.sparePartUpdate.serviceCharge +
      booking.emergencyFee
    );
  }
  return booking.inspectionFee + booking.baseLabour + booking.emergencyFee;
}
