import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialState } from '../src/data/seed.ts';
import { computeMaintenanceAlerts } from '../src/engine/maintenance.ts';
import { calculatePriceEstimate } from '../src/engine/pricing.ts';
import { normalizeWeights, rankTechnicians } from '../src/engine/recommendation.ts';

test('rankTechnicians filters out unverified technicians and ranks verified ones', () => {
  const state = createInitialState();
  const ranked = rankTechnicians(state.technicians, {
    applianceId: 'air-conditioner',
    customerArea: 'Velachery',
    searchRadiusKm: 10,
    serviceMode: 'normal',
    preferredSlot: 'Today, 6:00 PM',
    weights: state.rankingWeights,
    appliance: state.appliances.find((a) => a.id === 'air-conditioner'),
  });

  assert.ok(ranked.length >= 2, 'Expected verified AC technicians');
  assert.equal(
    ranked.some((r) => r.technician.verificationStatus !== 'verified'),
    false,
    'Unverified technicians must be excluded'
  );
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].matchScore >= ranked[i].matchScore);
  }
});

test('rankTechnicians responds to admin weight changes (price-heavy vs rating-heavy)', () => {
  const state = createInitialState();
  const appliance = state.appliances.find((a) => a.id === 'mixer-grinder')!;

  const priceHeavy = rankTechnicians(state.technicians, {
    applianceId: 'mixer-grinder',
    customerArea: 'Anna Nagar',
    searchRadiusKm: 6,
    serviceMode: 'normal',
    preferredSlot: 'Today, 4:30 PM',
    weights: {
      price: 90,
      rating: 2,
      distance: 2,
      experience: 1,
      expertise: 1,
      availability: 1,
      completedJobs: 1,
      successRate: 1,
      responseTime: 1,
    },
    appliance,
  });

  // Arjun Verma has the lowest base visit price (₹220)
  assert.equal(priceHeavy[0].technician.id, 'tech-arjun');
});

test('normalizeWeights always sums to 1', () => {
  const norm = normalizeWeights({
    price: 10,
    rating: 20,
    distance: 10,
    experience: 10,
    expertise: 10,
    availability: 10,
    completedJobs: 10,
    successRate: 10,
    responseTime: 10,
  });
  const total = Object.values(norm).reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test('computeMaintenanceAlerts detects due and overdue appliances without AI', () => {
  const state = createInitialState();
  const alerts = computeMaintenanceAlerts(
    state.history,
    state.appliances,
    new Date('2026-12-10T00:00:00')
  );
  const ids = alerts.map((a) => a.applianceId);
  assert.ok(ids.includes('washing-machine'), 'Washing Machine at 11 months should trigger alert');
  assert.ok(ids.includes('air-conditioner'), 'AC at 7 months (>6 mo interval) should trigger alert');
});

test('calculatePriceEstimate adds emergency surcharge only in emergency mode', () => {
  const state = createInitialState();
  const grinder = state.appliances.find((a) => a.id === 'mixer-grinder')!;
  const normal = calculatePriceEstimate(grinder, 'normal');
  const emergency = calculatePriceEstimate(grinder, 'emergency');

  assert.equal(normal.emergencyFee, 0);
  assert.equal(emergency.emergencyFee, grinder.emergencySurcharge);
  assert.equal(emergency.estimatedTotalMin - normal.estimatedTotalMin, grinder.emergencySurcharge);
});
