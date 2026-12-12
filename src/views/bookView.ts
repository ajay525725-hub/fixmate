import { SERVICE_AREAS, TIME_SLOTS } from '../data/seed';
import { calculatePriceEstimate } from '../engine/pricing';
import { rankTechnicians } from '../engine/recommendation';
import { store } from '../state/store';
import type { ApplianceId, FixMateState, RankedTechnician, ServiceMode } from '../types/fixmate';
import { esc, openModal, showToast } from '../utils/format';
import { boltIcon, shieldCheckIcon } from '../utils/icons';

export interface BookingDraft {
  applianceId: ApplianceId;
  brandModel: string;
  problemDescription: string;
  mediaAttachments: string[];
  area: string;
  address: string;
  searchRadiusKm: number;
  serviceMode: ServiceMode;
  scheduledSlot: string;
  compareIds: string[];
}

export function createDefaultDraft(state: FixMateState): BookingDraft {
  const activeAddr =
    state.customer.addresses.find((a) => a.id === state.customer.activeAddressId) ??
    state.customer.addresses[0];
  return {
    applianceId: 'mixer-grinder',
    brandModel: 'Preethi Zodiac',
    problemDescription: 'Motor not working and stops immediately after switching on.',
    mediaAttachments: [],
    area: activeAddr?.area ?? 'Anna Nagar',
    address: activeAddr?.fullAddress ?? 'Plot 24, 2nd Avenue, Anna Nagar, Chennai',
    searchRadiusKm: 6,
    serviceMode: 'normal',
    scheduledSlot: TIME_SLOTS[1],
    compareIds: [],
  };
}

export function renderBookView(state: FixMateState, draft: BookingDraft): string {
  const appliance =
    state.appliances.find((a) => a.id === draft.applianceId) ?? state.appliances[0];
  const estimate = calculatePriceEstimate(appliance, draft.serviceMode);

  const ranked = rankTechnicians(state.technicians, {
    applianceId: appliance.id,
    customerArea: draft.area,
    searchRadiusKm: draft.searchRadiusKm,
    serviceMode: draft.serviceMode,
    preferredSlot: draft.scheduledSlot,
    weights: state.rankingWeights,
    appliance,
  });

  return `
    <div class="section-head" style="margin-bottom:1.5rem;">
      <div>
        <h1 class="section-title" style="font-size:1.65rem;">Book Doorstep Repair &amp; Compare Technicians</h1>
        <p class="section-sub">Describe the appliance issue, preview transparent pricing, and choose from ranked verified technicians near ${esc(draft.area)}.</p>
      </div>
      ${
        draft.compareIds.length >= 2
          ? `<button type="button" class="btn btn-primary btn-sm" id="open-compare-modal-btn">Compare Selected (${draft.compareIds.length})</button>`
          : `<span class="badge badge-neutral">Select 2+ technicians to compare side-by-side</span>`
      }
    </div>

    <div class="booking-layout">
      <section class="card card-padded">
        <h2 style="font-size:1.08rem;font-weight:700;margin-bottom:1rem;">1. Service Request &amp; Estimate</h2>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="book-appliance">Appliance Category</label>
            <select class="select" id="book-appliance">
              ${state.appliances
                .map(
                  (app) =>
                    `<option value="${esc(app.id)}" ${app.id === appliance.id ? 'selected' : ''}>${esc(app.name)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="field">
            <label class="field-label" for="book-brand">Brand &amp; Model</label>
            <input class="input" id="book-brand" type="text" value="${esc(draft.brandModel)}" placeholder="e.g., Preethi, LG Front Load, Sony" />
            <div class="chip-row">
              ${appliance.popularBrands
                .map(
                  (brand) =>
                    `<button type="button" class="chip-btn" data-brand-chip="${esc(brand)}">${esc(brand)}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="book-problem">Problem Description</label>
            <textarea class="textarea" id="book-problem" rows="3" placeholder="Describe symptoms...">${esc(draft.problemDescription)}</textarea>
            <div class="chip-row">
              ${appliance.commonIssues
                .map(
                  (issue) =>
                    `<button type="button" class="chip-btn" data-issue-chip="${esc(issue)}">${esc(issue)}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="book-media">Photos / Video (Optional)</label>
            <input class="input" id="book-media" type="file" accept="image/*,video/*" multiple />
            ${
              draft.mediaAttachments.length > 0
                ? `<div class="chip-row">${draft.mediaAttachments
                    .map((name) => `<span class="badge badge-blue">${esc(name)}</span>`)
                    .join('')}</div>`
                : `<span style="font-size:0.76rem;color:var(--text-muted);">Attach a short video or photo to help the technician bring the right spare parts.</span>`
            }
          </div>

          <div class="grid-2">
            <div class="field">
              <label class="field-label" for="book-area">Location Area</label>
              <select class="select" id="book-area">
                ${SERVICE_AREAS.map(
                  (area) =>
                    `<option value="${esc(area)}" ${area === draft.area ? 'selected' : ''}>${esc(area)}</option>`
                ).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="book-radius">Search Radius</label>
              <select class="select" id="book-radius">
                ${[3, 5, 6, 8, 12]
                  .map(
                    (km) =>
                      `<option value="${km}" ${km === draft.searchRadiusKm ? 'selected' : ''}>Within ${km} km</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="book-address">Doorstep Address</label>
            <input class="input" id="book-address" type="text" value="${esc(draft.address)}" />
          </div>

          <div class="field">
            <span class="field-label">Service Priority</span>
            <div class="mode-toggle">
              <button type="button" class="mode-option ${draft.serviceMode === 'normal' ? 'is-active' : ''}" data-mode-pick="normal">
                <strong style="display:block;font-size:0.86rem;">Normal Service</strong>
                <span style="font-size:0.75rem;color:var(--text-secondary);">Choose convenient slot</span>
              </button>
              <button type="button" class="mode-option ${draft.serviceMode === 'emergency' ? 'is-active' : ''}" data-mode-pick="emergency">
                <strong style="display:flex;align-items:center;gap:0.3rem;font-size:0.86rem;color:var(--accent);">
                  ${boltIcon(14)} Emergency Repair
                </strong>
                <span style="font-size:0.75rem;color:var(--text-secondary);">Immediate nearest pro (+&#8377;${appliance.emergencySurcharge})</span>
              </button>
            </div>
          </div>

          ${
            draft.serviceMode === 'normal'
              ? `
            <div class="field">
              <label class="field-label" for="book-slot">Preferred Date &amp; Time</label>
              <select class="select" id="book-slot">
                ${TIME_SLOTS.map(
                  (slot) =>
                    `<option value="${esc(slot)}" ${slot === draft.scheduledSlot ? 'selected' : ''}>${esc(slot)}</option>`
                ).join('')}
              </select>
            </div>
          `
              : `<div class="badge badge-orange" style="justify-content:center;padding:0.5rem;">Emergency Mode: Prioritizing immediate availability &amp; nearest distance</div>`
          }

          <div class="estimate-box">
            <div style="font-size:0.82rem;font-weight:700;margin-bottom:0.4rem;">Transparent Price Estimation &mdash; ${esc(appliance.name)}</div>
            <div class="estimate-line"><span>Inspection fee</span><span class="mono">&#8377;${estimate.inspectionFee}</span></div>
            <div class="estimate-line"><span>Estimated labour</span><span class="mono">&#8377;${estimate.estimatedLabour}</span></div>
            <div class="estimate-line"><span>Possible spare parts</span><span class="mono">&#8377;${estimate.partsMin}&ndash;&#8377;${estimate.partsMax}</span></div>
            ${
              estimate.emergencyFee > 0
                ? `<div class="estimate-line"><span>Emergency dispatch fee</span><span class="mono">&#8377;${estimate.emergencyFee}</span></div>`
                : ''
            }
            <div class="estimate-total">
              <span>Estimated Total</span>
              <span class="mono" style="color:var(--accent);">&#8377;${estimate.estimatedTotalMin}&ndash;&#8377;${estimate.estimatedTotalMax}</span>
            </div>
            <p style="font-size:0.74rem;color:var(--text-muted);margin-top:0.45rem;">
              Final cost only changes if new parts are required onsite, and requires your in-app approval before repair continues.
            </p>
          </div>
        </div>
      </section>

      <section>
        <div class="section-head" style="margin-bottom:0.85rem;">
          <div>
            <h2 style="font-size:1.08rem;font-weight:700;">2. Smart Recommended Technicians (${ranked.length})</h2>
            <p class="section-sub">Filtered by verified status, ${esc(appliance.name)} expertise, and ${draft.searchRadiusKm} km radius.</p>
          </div>
        </div>

        <div class="tech-list">
          ${
            ranked.length === 0
              ? `<div class="card card-padded">
                  <p style="font-weight:600;">No verified technicians found within ${draft.searchRadiusKm} km.</p>
                  <p style="font-size:0.86rem;color:var(--text-secondary);margin-top:0.3rem;">Try expanding your search radius to 8 km or 12 km.</p>
                </div>`
              : ranked.map((item, idx) => renderTechnicianCard(item, idx === 0, draft, appliance.defaultWarrantyDays)).join('')
          }
        </div>
      </section>
    </div>
  `;
}

function renderTechnicianCard(
  item: RankedTechnician,
  isBest: boolean,
  draft: BookingDraft,
  warrantyDays: number
): string {
  const { technician } = item;
  const isCompared = draft.compareIds.includes(technician.id);
  const availLabel =
    technician.availabilityMinutes === 0
      ? 'Available Now'
      : technician.availabilityMinutes < 60
        ? `In ${technician.availabilityMinutes} min`
        : `In ${Math.round(technician.availabilityMinutes / 60)} hrs`;
  const hasPreferredSlot =
    draft.serviceMode === 'emergency' || technician.availableSlots.includes(draft.scheduledSlot);

  return `
    <article class="card tech-card ${isBest ? 'is-best' : ''}">
      <div class="tech-top">
        <div class="tech-identity">
          <div class="avatar-circle" style="background:${esc(technician.accentColor)};">${esc(technician.initials)}</div>
          <div>
            <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
              <h3 style="font-size:1.02rem;font-weight:700;">${esc(technician.name)}</h3>
              <span class="badge badge-green">${shieldCheckIcon(12)} Verified</span>
              ${isBest ? `<span class="badge badge-orange">Best Overall Match</span>` : ''}
            </div>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:0.15rem;">
              ${esc(technician.area)} &middot; ${technician.completedJobs} completed jobs &middot; ${technician.warrantyDays || warrantyDays}-day warranty
            </p>
          </div>
        </div>

        <div class="match-ring">
          <div class="match-percent">${item.matchScore}%</div>
          <div style="font-size:0.72rem;color:var(--text-muted);">Match Score</div>
        </div>
      </div>

      <div class="tech-metrics-bar">
        <div class="tech-metric-cell"><span>Visit Price</span><strong class="mono">&#8377;${item.estimatedQuote}</strong></div>
        <div class="tech-metric-cell"><span>Rating</span><strong>${technician.rating.toFixed(1)} &#9733;</strong></div>
        <div class="tech-metric-cell"><span>Distance</span><strong>${item.distanceKm} km</strong></div>
        <div class="tech-metric-cell"><span>Experience</span><strong>${technician.experienceYears} yrs</strong></div>
        <div class="tech-metric-cell"><span>Availability</span><strong>${esc(availLabel)}</strong></div>
      </div>

      <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:0.85rem;">
        <strong style="color:var(--text-primary);">Why recommended:</strong> ${esc(item.recommendationReason)}
        ${
          !hasPreferredSlot
            ? `<span class="badge badge-amber" style="margin-left:0.4rem;">Slot ${esc(draft.scheduledSlot)} tight</span>`
            : ''
        }
      </p>

      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.65rem;">
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">
          <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.82rem;cursor:pointer;">
            <input type="checkbox" data-compare-toggle="${esc(technician.id)}" ${isCompared ? 'checked' : ''} />
            Compare
          </label>
          <button type="button" class="btn btn-secondary btn-sm" data-score-modal="${esc(technician.id)}">Score Breakdown</button>
          <button type="button" class="btn btn-ghost btn-sm" data-profile-modal="${esc(technician.id)}">Profile &amp; Reviews</button>
        </div>

        <button type="button" class="btn btn-primary btn-sm" data-book-tech="${esc(technician.id)}" data-match-score="${item.matchScore}">
          Book ${esc(technician.name.split(' ')[0])}
        </button>
      </div>
    </article>
  `;
}

export function bindBookEvents(
  container: HTMLElement,
  state: FixMateState,
  draft: BookingDraft,
  onDraftChange: (next: BookingDraft) => void,
  onBooked: () => void
): void {
  const appliance =
    state.appliances.find((a) => a.id === draft.applianceId) ?? state.appliances[0];
  const estimate = calculatePriceEstimate(appliance, draft.serviceMode);
  const ranked = rankTechnicians(state.technicians, {
    applianceId: appliance.id,
    customerArea: draft.area,
    searchRadiusKm: draft.searchRadiusKm,
    serviceMode: draft.serviceMode,
    preferredSlot: draft.scheduledSlot,
    weights: state.rankingWeights,
    appliance,
  });

  container.querySelector('#book-appliance')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLSelectElement).value as ApplianceId;
    const nextApp = state.appliances.find((a) => a.id === val);
    onDraftChange({
      ...draft,
      applianceId: val,
      brandModel: nextApp?.popularBrands[0] ?? '',
      problemDescription: nextApp?.commonIssues[0] ?? '',
      compareIds: [],
    });
  });

  container.querySelector('#book-brand')?.addEventListener('input', (e) => {
    draft.brandModel = (e.target as HTMLInputElement).value;
  });

  container.querySelector('#book-problem')?.addEventListener('input', (e) => {
    draft.problemDescription = (e.target as HTMLTextAreaElement).value;
  });

  container.querySelector('#book-address')?.addEventListener('input', (e) => {
    draft.address = (e.target as HTMLInputElement).value;
  });

  container.querySelectorAll<HTMLButtonElement>('[data-brand-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onDraftChange({ ...draft, brandModel: btn.dataset['brandChip'] ?? '' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-issue-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onDraftChange({ ...draft, problemDescription: btn.dataset['issueChip'] ?? '' });
    });
  });

  container.querySelector('#book-media')?.addEventListener('change', (e) => {
    const files = Array.from((e.target as HTMLInputElement).files ?? []).map((f) => f.name);
    onDraftChange({ ...draft, mediaAttachments: files });
  });

  container.querySelector('#book-area')?.addEventListener('change', (e) => {
    onDraftChange({ ...draft, area: (e.target as HTMLSelectElement).value });
  });

  container.querySelector('#book-radius')?.addEventListener('change', (e) => {
    onDraftChange({ ...draft, searchRadiusKm: Number((e.target as HTMLSelectElement).value) });
  });

  container.querySelector('#book-slot')?.addEventListener('change', (e) => {
    onDraftChange({ ...draft, scheduledSlot: (e.target as HTMLSelectElement).value });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-mode-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onDraftChange({
        ...draft,
        serviceMode: (btn.dataset['modePick'] as ServiceMode) ?? 'normal',
      });
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-compare-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.dataset['compareToggle']!;
      const exists = draft.compareIds.includes(id);
      const nextIds = exists
        ? draft.compareIds.filter((item) => item !== id)
        : [...draft.compareIds.slice(-2), id];
      onDraftChange({ ...draft, compareIds: nextIds });
    });
  });

  container.querySelector('#open-compare-modal-btn')?.addEventListener('click', () => {
    const items = ranked.filter((r) => draft.compareIds.includes(r.technician.id));
    if (items.length < 2) return;
    openModal(
      `Compare Technicians — ${appliance.name}`,
      `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Factor</th>
              ${items.map((i) => `<th>${esc(i.technician.name)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            <tr><td><strong>Match Score</strong></td>${items.map((i) => `<td class="mono" style="color:var(--accent);font-weight:700;">${i.matchScore}%</td>`).join('')}</tr>
            <tr><td>Estimated Quote</td>${items.map((i) => `<td class="mono">&#8377;${i.estimatedQuote}</td>`).join('')}</tr>
            <tr><td>Customer Rating</td>${items.map((i) => `<td>${i.technician.rating.toFixed(1)} &#9733;</td>`).join('')}</tr>
            <tr><td>Distance</td>${items.map((i) => `<td>${i.distanceKm} km</td>`).join('')}</tr>
            <tr><td>Experience</td>${items.map((i) => `<td>${i.technician.experienceYears} yrs</td>`).join('')}</tr>
            <tr><td>Completed Jobs</td>${items.map((i) => `<td>${i.technician.completedJobs}</td>`).join('')}</tr>
            <tr><td>Success Rate</td>${items.map((i) => `<td>${i.technician.successRate}%</td>`).join('')}</tr>
            <tr><td>Response Time</td>${items.map((i) => `<td>${i.technician.responseMinutes} min</td>`).join('')}</tr>
            <tr><td>Warranty</td>${items.map((i) => `<td>${i.technician.warrantyDays} days</td>`).join('')}</tr>
          </tbody>
        </table>
      </div>
    `
    );
  });

  container.querySelectorAll<HTMLButtonElement>('[data-score-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = ranked.find((r) => r.technician.id === btn.dataset['scoreModal']);
      if (!target) return;
      openModal(
        `Match Score Breakdown — ${target.technician.name} (${target.matchScore}%)`,
        `
        <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:1rem;">
          Scores combine all 9 admin-configured weighting factors for <strong>${esc(appliance.name)}</strong> in <strong>${esc(draft.area)}</strong>.
        </p>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Factor</th><th>Technician Value</th><th>Factor Score</th><th>Admin Weight</th></tr>
            </thead>
            <tbody>
              ${target.breakdown
                .map(
                  (row) => `
                  <tr>
                    <td><strong>${esc(row.label)}</strong></td>
                    <td class="mono">${esc(row.rawValue)}</td>
                    <td class="mono">${row.normalizedScore}/100</td>
                    <td class="mono">${row.weightPercent}%</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      );
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-profile-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tech = state.technicians.find((t) => t.id === btn.dataset['profileModal']);
      if (!tech) return;
      openModal(
        `${tech.name} — Verified Technician Profile`,
        `
        <div style="display:grid;gap:0.9rem;">
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <span class="badge badge-green">ID Verified: ${esc(tech.idDocumentNumber)}</span>
            <span class="badge badge-neutral">${tech.experienceYears} yrs experience</span>
            <span class="badge badge-neutral">${tech.completedJobs} completed jobs</span>
            <span class="badge badge-orange">${tech.successRate}% success rate</span>
          </div>
          <p style="font-size:0.88rem;"><strong>Skills:</strong> ${esc(tech.skills.join(', '))}</p>
          <p style="font-size:0.88rem;"><strong>Service Areas:</strong> ${esc(tech.serviceAreas.join(', '))}</p>
          <p style="font-size:0.88rem;"><strong>Available Time Slots:</strong> ${esc(tech.availableSlots.join(' · '))}</p>
          <div>
            <h4 style="font-size:0.92rem;margin-bottom:0.5rem;">Recent Customer Reviews</h4>
            ${
              tech.reviews.length === 0
                ? `<p style="font-size:0.84rem;color:var(--text-muted);">No written reviews yet.</p>`
                : tech.reviews
                    .map(
                      (r) => `
                      <div style="padding:0.65rem;border:1px solid var(--border);border-radius:10px;margin-bottom:0.5rem;">
                        <div style="display:flex;justify-content:space-between;font-size:0.8rem;">
                          <strong>${esc(r.customerName)} &middot; ${esc(r.applianceName)}</strong>
                          <span>${'&#9733;'.repeat(r.rating)}</span>
                        </div>
                        <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0.25rem;">${esc(r.comment)}</p>
                      </div>
                    `
                    )
                    .join('')
            }
          </div>
        </div>
      `
      );
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-book-tech]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!draft.problemDescription.trim()) {
        showToast('Please describe the appliance problem before booking.');
        return;
      }
      const techId = btn.dataset['bookTech']!;
      const score = Number(btn.dataset['matchScore'] ?? 90);
      const booking = store.createBooking({
        applianceId: appliance.id,
        brandModel: draft.brandModel,
        problemDescription: draft.problemDescription.trim(),
        mediaAttachments: draft.mediaAttachments,
        area: draft.area,
        address: draft.address,
        searchRadiusKm: draft.searchRadiusKm,
        serviceMode: draft.serviceMode,
        scheduledSlot: draft.serviceMode === 'emergency' ? 'Immediate Emergency Dispatch' : draft.scheduledSlot,
        technicianId: techId,
        matchScoreAtBooking: score,
        estimatedTotalMin: estimate.estimatedTotalMin,
        estimatedTotalMax: estimate.estimatedTotalMax,
        inspectionFee: estimate.inspectionFee,
        baseLabour: estimate.estimatedLabour,
        emergencyFee: estimate.emergencyFee,
      });
      showToast(`Booked ${booking.technicianName} (${booking.id})!`);
      onBooked();
    });
  });
}
