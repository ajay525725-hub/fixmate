import { DEFAULT_WEIGHTS } from '../data/seed';
import { normalizeWeights, rankTechnicians } from '../engine/recommendation';
import { store } from '../state/store';
import type { ApplianceId, FixMateState, RankingWeights } from '../types/fixmate';
import { esc, showToast } from '../utils/format';

const WEIGHT_LABELS: { key: keyof RankingWeights; label: string }[] = [
  { key: 'price', label: 'Service Cost' },
  { key: 'rating', label: 'Customer Rating' },
  { key: 'distance', label: 'Distance' },
  { key: 'experience', label: 'Experience' },
  { key: 'expertise', label: 'Appliance Expertise' },
  { key: 'availability', label: 'Availability' },
  { key: 'completedJobs', label: 'Completed Jobs' },
  { key: 'successRate', label: 'Success Rate' },
  { key: 'responseTime', label: 'Response Time' },
];

export function renderAdminView(state: FixMateState): string {
  const verifiedCount = state.technicians.filter((t) => t.verificationStatus === 'verified').length;
  const pendingCount = state.technicians.filter((t) => t.verificationStatus === 'pending').length;
  const emergencyCount = state.bookings.filter((b) => b.serviceMode === 'emergency').length;
  const activeCount = state.bookings.filter(
    (b) => b.stage !== 'completed' && b.stage !== 'cancelled'
  ).length;
  const completedCount = state.bookings.filter((b) => b.stage === 'completed').length;

  const totalRevenue =
    state.history.reduce((sum, h) => sum + h.totalCost, 0) +
    state.bookings.reduce((sum, b) => sum + (b.payment?.amount ?? 0), 0);
  const avgRepairCost =
    state.history.length > 0 ? Math.round(totalRevenue / Math.max(state.history.length, 1)) : 0;

  const norm = normalizeWeights(state.rankingWeights);
  const livePreview = rankTechnicians(state.technicians, {
    applianceId: 'mixer-grinder',
    customerArea: 'Anna Nagar',
    searchRadiusKm: 6,
    serviceMode: 'normal',
    preferredSlot: 'Today, 4:30 PM',
    weights: state.rankingWeights,
    appliance: state.appliances[0],
  });

  // Count repairs by appliance across history + bookings
  const counts = new Map<string, number>();
  for (const h of state.history) {
    counts.set(h.applianceName, (counts.get(h.applianceName) ?? 0) + 1);
  }
  for (const b of state.bookings) {
    counts.set(b.applianceName, (counts.get(b.applianceName) ?? 0) + 1);
  }
  const topAppliances = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const maxAppCount = Math.max(1, ...topAppliances.map((x) => x[1]));

  return `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.65rem;">Admin Control &amp; Analytics Dashboard</h1>
        <p class="section-sub">Configure 9-factor recommendation weights, verify technicians, manage appliance pricing, and monitor operations.</p>
      </div>
      <button type="button" class="btn btn-danger-outline btn-sm" id="admin-reset-demo-btn">Reset Demo Data</button>
    </div>

    <div class="grid-4" style="margin-bottom:1.5rem;">
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Technicians</span>
        <div class="mono" style="font-size:1.35rem;font-weight:700;margin-top:0.2rem;">${verifiedCount} Verified / ${pendingCount} Pending</div>
      </article>
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Bookings</span>
        <div class="mono" style="font-size:1.35rem;font-weight:700;margin-top:0.2rem;">${activeCount} Active / ${completedCount} Done</div>
      </article>
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Platform Revenue</span>
        <div class="mono" style="font-size:1.35rem;font-weight:700;color:var(--accent);margin-top:0.2rem;">&#8377;${totalRevenue.toLocaleString('en-IN')}</div>
      </article>
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Avg Repair Cost &amp; Emergency</span>
        <div class="mono" style="font-size:1.35rem;font-weight:700;margin-top:0.2rem;">&#8377;${avgRepairCost} &middot; ${emergencyCount} Emerg.</div>
      </article>
    </div>

    <div class="grid-2" style="align-items:start;margin-bottom:1.5rem;">
      <section class="card card-padded">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem;">
          <h2 style="font-size:1.05rem;font-weight:700;">Technician Ranking Algorithm Weights</h2>
          <button type="button" class="btn btn-secondary btn-sm" id="reset-weights-btn">Default Weights</button>
        </div>
        <div style="display:grid;gap:0.6rem;">
          ${WEIGHT_LABELS.map(
            (w) => `
            <div style="display:grid;grid-template-columns:150px 1fr 56px;align-items:center;gap:0.65rem;">
              <label for="weight-${w.key}" style="font-size:0.82rem;font-weight:600;">${esc(w.label)}</label>
              <input id="weight-${w.key}" type="range" min="0" max="40" value="${state.rankingWeights[w.key]}" data-weight-slider="${w.key}" />
              <span class="mono" style="font-size:0.8rem;text-align:right;">${Math.round(norm[w.key] * 100)}%</span>
            </div>
          `
          ).join('')}
        </div>

        <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--border);">
          <strong style="font-size:0.82rem;">Live Ranking Preview (Mixer Grinder, Anna Nagar):</strong>
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-top:0.45rem;">
            ${livePreview
              .slice(0, 3)
              .map(
                (item, idx) =>
                  `<span class="badge ${idx === 0 ? 'badge-orange' : 'badge-neutral'}">#${idx + 1} ${esc(item.technician.name)} (${item.matchScore}%)</span>`
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="card card-padded">
        <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.85rem;">Most Repaired Appliances</h2>
        <div style="display:grid;gap:0.65rem;margin-bottom:1.25rem;">
          ${topAppliances
            .map(([name, count]) => {
              const pct = Math.round((count / maxAppCount) * 100);
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:0.2rem;">
                    <span>${esc(name)}</span>
                    <strong class="mono">${count} jobs</strong>
                  </div>
                  <div style="height:8px;border-radius:999px;background:var(--bg-subtle);overflow:hidden;">
                    <div style="width:${pct}%;height:100%;background:var(--accent);"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <h3 style="font-size:0.95rem;font-weight:700;margin-bottom:0.6rem;">Complaints &amp; Disputes</h3>
        ${state.complaints
          .map(
            (c) => `
          <div style="padding:0.65rem;border:1px solid var(--border);border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <div style="font-size:0.82rem;">
              <strong>${esc(c.bookingId)}</strong> (${esc(c.customerName)}): ${esc(c.subject)}
            </div>
            <span class="badge ${c.status === 'resolved' ? 'badge-green' : 'badge-amber'}">${esc(c.status)}</span>
          </div>
        `
          )
          .join('')}
      </section>
    </div>

    <section class="card card-padded" style="margin-bottom:1.5rem;">
      <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.85rem;">Technician Verification &amp; Account Management</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Technician</th>
              <th>Area &amp; KYC ID</th>
              <th>Rating &amp; Jobs</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${state.technicians
              .map(
                (t) => `
              <tr>
                <td><strong>${esc(t.name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${esc(t.skills.slice(0, 3).join(', '))}</div></td>
                <td>${esc(t.area)}<div class="mono" style="font-size:0.75rem;color:var(--text-muted);">${esc(t.idDocumentNumber)}</div></td>
                <td class="mono">${t.rating.toFixed(1)} &#9733; &middot; ${t.completedJobs} jobs</td>
                <td><span class="badge ${t.verificationStatus === 'verified' ? 'badge-green' : t.verificationStatus === 'pending' ? 'badge-amber' : 'badge-red'}">${esc(t.verificationStatus)}</span></td>
                <td>
                  ${
                    t.verificationStatus !== 'verified'
                      ? `<button type="button" class="btn btn-primary btn-sm" data-verify-tech="${esc(t.id)}" data-verify-status="verified">Verify</button>`
                      : `<button type="button" class="btn btn-danger-outline btn-sm" data-verify-tech="${esc(t.id)}" data-verify-status="suspended">Suspend</button>`
                  }
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card card-padded">
      <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.85rem;">Appliance Base Pricing &amp; Maintenance Intervals</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Appliance</th>
              <th>Inspection (&#8377;)</th>
              <th>Base Labour (&#8377;)</th>
              <th>Maintenance Interval (Months)</th>
              <th>Save</th>
            </tr>
          </thead>
          <tbody>
            ${state.appliances
              .map(
                (a) => `
              <tr>
                <td><strong>${esc(a.name)}</strong></td>
                <td><input class="input" style="max-width:95px;" type="number" value="${a.inspectionFee}" data-app-insp="${esc(a.id)}" /></td>
                <td><input class="input" style="max-width:95px;" type="number" value="${a.baseLabour}" data-app-labour="${esc(a.id)}" /></td>
                <td><input class="input" style="max-width:95px;" type="number" value="${a.maintenanceIntervalMonths}" data-app-maint="${esc(a.id)}" /></td>
                <td><button type="button" class="btn btn-secondary btn-sm" data-save-appliance="${esc(a.id)}">Update</button></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function bindAdminEvents(container: HTMLElement, state: FixMateState): void {
  container.querySelectorAll<HTMLInputElement>('[data-weight-slider]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.dataset['weightSlider'] as keyof RankingWeights;
      store.updateRankingWeights({
        ...state.rankingWeights,
        [key]: Number(slider.value),
      });
    });
  });

  container.querySelector('#reset-weights-btn')?.addEventListener('click', () => {
    store.updateRankingWeights({ ...DEFAULT_WEIGHTS });
    showToast('Ranking weights restored to default.');
  });

  container.querySelector('#admin-reset-demo-btn')?.addEventListener('click', () => {
    store.resetDemoData();
    showToast('Demo state reset to initial FixMate dataset.');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-verify-tech]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['verifyTech']!;
      const status = btn.dataset['verifyStatus'] as 'verified' | 'suspended';
      store.setTechnicianVerification(id, status);
      showToast(`Technician status updated to ${status}.`);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-save-appliance]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['saveAppliance'] as ApplianceId;
      const inspectionFee = Number(
        container.querySelector<HTMLInputElement>(`[data-app-insp="${id}"]`)?.value ?? 50
      );
      const baseLabour = Number(
        container.querySelector<HTMLInputElement>(`[data-app-labour="${id}"]`)?.value ?? 150
      );
      const maintenanceIntervalMonths = Number(
        container.querySelector<HTMLInputElement>(`[data-app-maint="${id}"]`)?.value ?? 12
      );
      store.updateAppliancePricing(id, {
        inspectionFee: Math.max(0, inspectionFee),
        baseLabour: Math.max(0, baseLabour),
        maintenanceIntervalMonths: Math.max(1, maintenanceIntervalMonths),
      });
      showToast('Appliance pricing & maintenance interval updated.');
    });
  });
}
