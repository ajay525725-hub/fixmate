import { computeMaintenanceAlerts } from '../engine/maintenance';
import { rankTechnicians } from '../engine/recommendation';
import type { ApplianceId, FixMateState, ServiceMode } from '../types/fixmate';
import { esc } from '../utils/format';
import { applianceIcon, boltIcon, shieldCheckIcon } from '../utils/icons';

export interface HomeActions {
  onStartBooking: (applianceId: ApplianceId, mode?: ServiceMode) => void;
  onOpenMyServices: () => void;
}

export function renderHomeView(state: FixMateState): string {
  const alerts = computeMaintenanceAlerts(state.history, state.appliances, new Date('2026-12-10'));
  const sampleTop = rankTechnicians(state.technicians, {
    applianceId: 'mixer-grinder',
    customerArea: 'Anna Nagar',
    searchRadiusKm: 5,
    serviceMode: 'normal',
    preferredSlot: 'Today, 4:30 PM',
    weights: state.rankingWeights,
    appliance: state.appliances[0],
  }).slice(0, 3);

  return `
    <section class="hero-grid">
      <div>
        <div class="verified-pill">
          ${shieldCheckIcon(15)}
          <span>Verified technicians &middot; Doorstep service</span>
        </div>

        <h1 class="hero-title">
          Your appliance gets fixed <span class="hero-highlight">at home</span>, by the right technician.
        </h1>

        <p class="hero-subtitle">
          FixMate compares nearby verified technicians on price, rating, distance, experience and
          availability &mdash; then recommends the best overall match for your repair.
        </p>

        <div class="hero-cta-row">
          <button type="button" class="btn btn-primary" data-home-book="mixer-grinder" data-mode="normal">
            Book a repair
          </button>
          <button type="button" class="btn btn-secondary" data-home-book="mixer-grinder" data-mode="emergency">
            ${boltIcon(15)}
            <span>Emergency service</span>
          </button>
        </div>
      </div>

      <div class="card selector-card">
        <p class="selector-title">What needs fixing?</p>
        <div class="appliance-grid">
          ${state.appliances
            .map(
              (app) => `
              <button
                type="button"
                class="appliance-tile"
                data-home-book="${esc(app.id)}"
                data-mode="normal"
              >
                <span class="appliance-tile-icon">${applianceIcon(app.id)}</span>
                <span>${esc(app.name)}</span>
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    </section>

    ${
      alerts.length > 0
        ? `
      <section class="section-block">
        <div class="section-head">
          <div>
            <h2 class="section-title">Rule-Based Maintenance Reminders</h2>
            <p class="section-sub">Calculated automatically from your past service dates and appliance intervals (no AI diagnosis required).</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="home-view-history-btn">View Service History</button>
        </div>
        <div class="grid-2">
          ${alerts
            .map(
              (alert) => `
              <article class="card card-padded" style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;">
                <div>
                  <span class="badge ${alert.urgency === 'overdue' ? 'badge-red' : 'badge-amber'}">
                    ${alert.urgency === 'overdue' ? 'Maintenance Overdue' : 'Due Soon'} &middot; ${alert.monthsElapsed} mo elapsed
                  </span>
                  <h3 style="margin-top:0.55rem;font-size:1rem;">${esc(alert.applianceName)}</h3>
                  <p style="font-size:0.86rem;color:var(--text-secondary);margin-top:0.25rem;">${esc(alert.message)}</p>
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-home-book="${esc(alert.applianceId)}"
                  data-mode="normal"
                >
                  Schedule
                </button>
              </article>
            `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }

    <section class="section-block">
      <div class="section-head">
        <div>
          <h2 class="section-title">How Smart Technician Recommendation Works</h2>
          <p class="section-sub">Live preview for Mixer Grinder repair in Anna Nagar (5 km radius) ranked across 9 admin-weighted factors.</p>
        </div>
      </div>

      <div class="card card-padded">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Technician</th>
                <th>Estimated Quote</th>
                <th>Rating</th>
                <th>Distance</th>
                <th>Experience</th>
                <th>Availability</th>
                <th>Overall Match</th>
              </tr>
            </thead>
            <tbody>
              ${sampleTop
                .map((item, index) => {
                  const avail =
                    item.technician.availabilityMinutes === 0
                      ? 'Now'
                      : item.technician.availabilityMinutes < 60
                        ? `${item.technician.availabilityMinutes} min`
                        : `${Math.round(item.technician.availabilityMinutes / 60)} hrs`;
                  return `
                    <tr>
                      <td>
                        <span class="badge ${index === 0 ? 'badge-orange' : 'badge-neutral'}">
                          ${index === 0 ? '#1 Recommended' : `#${index + 1}`}
                        </span>
                      </td>
                      <td>
                        <strong>${esc(item.technician.name)}</strong>
                        <div style="font-size:0.75rem;color:var(--text-muted);">${esc(item.technician.area)} &middot; ${item.technician.successRate}% success</div>
                      </td>
                      <td class="mono">&#8377;${item.estimatedQuote}</td>
                      <td>${item.technician.rating.toFixed(1)} &#9733;</td>
                      <td>${item.distanceKm} km</td>
                      <td>${item.technician.experienceYears} yrs</td>
                      <td>${esc(avail)}</td>
                      <td><strong class="mono" style="color:var(--accent);">${item.matchScore}%</strong></td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="section-block">
      <div class="grid-3">
        <article class="card card-padded">
          <span class="badge badge-orange">01 / Transparent Estimates</span>
          <h3 style="margin-top:0.75rem;font-size:1.05rem;">Upfront Price Range</h3>
          <p style="font-size:0.87rem;color:var(--text-secondary);margin-top:0.35rem;">
            See inspection, labour, and expected spare-part ranges before booking. Any extra part discovered onsite requires your explicit approval.
          </p>
        </article>
        <article class="card card-padded">
          <span class="badge badge-green">02 / Live Lifecycle &amp; Chat</span>
          <h3 style="margin-top:0.75rem;font-size:1.05rem;">6-Stage Doorstep Tracking</h3>
          <p style="font-size:0.87rem;color:var(--text-secondary);margin-top:0.35rem;">
            Follow progress from acceptance to completion, share appliance photos/videos in chat, and pay digitally with an itemized invoice.
          </p>
        </article>
        <article class="card card-padded">
          <span class="badge badge-blue">03 / Protected Repairs</span>
          <h3 style="margin-top:0.75rem;font-size:1.05rem;">30&ndash;60 Day Service Warranty</h3>
          <p style="font-size:0.87rem;color:var(--text-secondary);margin-top:0.35rem;">
            Every completed repair includes a verified technician warranty window and one-click follow-up claim support if an issue recurs.
          </p>
        </article>
      </div>
    </section>
  `;
}

export function bindHomeEvents(container: HTMLElement, actions: HomeActions): void {
  container.querySelectorAll<HTMLButtonElement>('[data-home-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const appId = btn.dataset['homeBook'] as ApplianceId;
      const mode = (btn.dataset['mode'] as ServiceMode) || 'normal';
      actions.onStartBooking(appId, mode);
    });
  });

  container.querySelector('#home-view-history-btn')?.addEventListener('click', () => {
    actions.onOpenMyServices();
  });
}
