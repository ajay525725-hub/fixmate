import { TIME_SLOTS } from '../data/seed';
import { store } from '../state/store';
import type { FixMateState, RepairStage } from '../types/fixmate';
import { esc, showToast, stageBadge } from '../utils/format';

const NEXT_STAGE_MAP: Partial<Record<RepairStage, { next: RepairStage; label: string }>> = {
  pending_acceptance: { next: 'accepted', label: 'Accept Job' },
  accepted: { next: 'preparing', label: 'Mark Preparing' },
  preparing: { next: 'on_the_way', label: 'Start Travel (On the Way)' },
  on_the_way: { next: 'arrived', label: 'Mark Arrived' },
  arrived: { next: 'in_progress', label: 'Start Repair' },
  in_progress: { next: 'completed', label: 'Complete Repair & Issue Invoice' },
};

export function renderTechnicianView(state: FixMateState): string {
  const activeTech =
    state.technicians.find((t) => t.id === state.activeTechnicianId) ?? state.technicians[0];
  const jobs = state.bookings.filter((b) => b.technicianId === activeTech.id);

  return `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.65rem;">Technician Dashboard</h1>
        <p class="section-sub">Manage assigned service requests, live status tracking, spare parts billing, chat, and availability slots.</p>
      </div>
      <div style="display:flex;align-items:center;gap:0.6rem;">
        <label for="tech-switcher" style="font-size:0.82rem;font-weight:600;">Active Technician:</label>
        <select class="select" id="tech-switcher" style="width:auto;min-width:210px;">
          ${state.technicians
            .map(
              (t) =>
                `<option value="${esc(t.id)}" ${t.id === activeTech.id ? 'selected' : ''}>${esc(t.name)} (${esc(t.verificationStatus)})</option>`
            )
            .join('')}
        </select>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:1.5rem;">
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Total Earnings</span>
        <div class="mono" style="font-size:1.4rem;font-weight:700;color:var(--accent);margin-top:0.25rem;">&#8377;${activeTech.totalEarnings.toLocaleString('en-IN')}</div>
      </article>
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Completed Jobs</span>
        <div class="mono" style="font-size:1.4rem;font-weight:700;margin-top:0.25rem;">${activeTech.completedJobs}</div>
      </article>
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Customer Rating</span>
        <div class="mono" style="font-size:1.4rem;font-weight:700;margin-top:0.25rem;">${activeTech.rating.toFixed(2)} &#9733;</div>
      </article>
      <article class="card card-padded">
        <span style="font-size:0.78rem;color:var(--text-muted);">Success Rate</span>
        <div class="mono" style="font-size:1.4rem;font-weight:700;color:var(--success);margin-top:0.25rem;">${activeTech.successRate}%</div>
      </article>
    </div>

    <div class="grid-2" style="align-items:start;">
      <section style="display:grid;gap:1rem;">
        <h2 style="font-size:1.08rem;font-weight:700;">Assigned Service Requests (${jobs.length})</h2>
        ${
          jobs.length === 0
            ? `<div class="card card-padded"><p style="color:var(--text-secondary);">No active bookings assigned to ${esc(activeTech.name)} yet. Book this technician from <strong>Book repair</strong> to test live job flow.</p></div>`
            : jobs
                .map((job) => {
                  const badge = stageBadge(job.stage);
                  const nextAction = NEXT_STAGE_MAP[job.stage];
                  const awaitingApproval = job.sparePartUpdate?.status === 'pending_approval';

                  return `
                    <article class="card card-padded" style="display:grid;gap:0.85rem;">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;">
                        <div>
                          <span class="mono" style="font-size:0.78rem;color:var(--text-muted);">${esc(job.id)} &middot; ${esc(job.scheduledSlot)}</span>
                          <h3 style="font-size:1.04rem;font-weight:700;margin-top:0.2rem;">${esc(job.applianceName)} (${esc(job.brandModel)})</h3>
                          <p style="font-size:0.84rem;color:var(--text-secondary);">${esc(job.customerName)} &middot; ${esc(job.address)}</p>
                        </div>
                        <span class="badge ${badge.cls}">${esc(badge.text)}</span>
                      </div>

                      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                        ${
                          nextAction
                            ? `<button type="button" class="btn btn-primary btn-sm" data-tech-advance="${esc(job.id)}" data-next-stage="${esc(nextAction.next)}" ${awaitingApproval ? 'disabled title="Waiting for customer spare part approval"' : ''}>
                                ${esc(nextAction.label)}
                              </button>`
                            : ''
                        }
                        ${
                          job.stage === 'pending_acceptance'
                            ? `<button type="button" class="btn btn-danger-outline btn-sm" data-tech-reject="${esc(job.id)}">Decline Job</button>`
                            : ''
                        }
                      </div>

                      ${
                        job.stage !== 'completed' && job.stage !== 'cancelled'
                          ? `
                        <div style="padding:0.85rem;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);display:grid;gap:0.55rem;">
                          <strong style="font-size:0.82rem;">Add Spare Part / Repair Charges (Customer Approval Gate)</strong>
                          <div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:0.45rem;">
                            <input class="input" type="text" placeholder="Part name (e.g., Motor)" data-part-name="${esc(job.id)}" value="${esc(job.sparePartUpdate?.name ?? '')}" />
                            <input class="input" type="number" placeholder="Part ₹" data-part-cost="${esc(job.id)}" value="${job.sparePartUpdate?.partCost ?? 450}" />
                            <input class="input" type="number" placeholder="Labour ₹" data-part-labour="${esc(job.id)}" value="${job.sparePartUpdate?.labourCost ?? job.baseLabour}" />
                          </div>
                          <div style="display:flex;justify-content:space-between;align-items:center;">
                            <span style="font-size:0.76rem;color:var(--text-muted);">
                              ${
                                job.sparePartUpdate
                                  ? `Current quote status: <strong>${esc(job.sparePartUpdate.status)}</strong>`
                                  : 'Customer must approve before repair proceeds.'
                              }
                            </span>
                            <button type="button" class="btn btn-secondary btn-sm" data-send-part="${esc(job.id)}">Send Part Quote</button>
                          </div>
                        </div>
                      `
                          : ''
                      }

                      ${
                        job.warrantyClaim
                          ? `
                        <div style="padding:0.75rem;border-radius:10px;background:var(--warning-soft);display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                          <span style="font-size:0.82rem;"><strong>Warranty Claim (${esc(job.warrantyClaim.status)}):</strong> ${esc(job.warrantyClaim.reason)}</span>
                          ${
                            job.warrantyClaim.status === 'open'
                              ? `<button type="button" class="btn btn-primary btn-sm" data-tech-warranty="${esc(job.id)}">Schedule Follow-up</button>`
                              : ''
                          }
                        </div>
                      `
                          : ''
                      }

                      <div class="chat-box">
                        <div class="chat-messages">
                          ${job.chat
                            .map(
                              (m) => `
                            <div class="chat-bubble ${m.sender === 'technician' ? 'is-customer' : 'is-technician'}">
                              <div>${esc(m.text)}</div>
                              <div class="chat-meta">${esc(m.senderName)} &middot; ${esc(m.timestamp)}</div>
                            </div>
                          `
                            )
                            .join('')}
                        </div>
                        <div class="chat-input-row">
                          <input class="input" type="text" placeholder="Reply to ${esc(job.customerName)}..." data-tech-chat-input="${esc(job.id)}" />
                          <button type="button" class="btn btn-primary btn-sm" data-tech-chat-send="${esc(job.id)}">Reply</button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')
        }
      </section>

      <section style="display:grid;gap:1rem;">
        <article class="card card-padded">
          <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.75rem;">Available Time Slots</h2>
          <p style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:0.85rem;">Toggle your open slots (updates customer recommendations immediately):</p>
          <div class="chip-row">
            ${TIME_SLOTS.map((slot) => {
              const active = activeTech.availableSlots.includes(slot);
              return `<button type="button" class="chip-btn ${active ? 'is-active' : ''}" data-slot-toggle="${esc(slot)}">${active ? '✓ ' : '+ '}${esc(slot)}</button>`;
            }).join('')}
          </div>
        </article>

        <article class="card card-padded">
          <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.65rem;">Profile, Skills &amp; Service Areas</h2>
          <p style="font-size:0.85rem;margin-bottom:0.4rem;"><strong>Verification:</strong> <span class="badge ${activeTech.verificationStatus === 'verified' ? 'badge-green' : 'badge-amber'}">${esc(activeTech.verificationStatus)}</span></p>
          <p style="font-size:0.85rem;margin-bottom:0.4rem;"><strong>Service Areas:</strong> ${esc(activeTech.serviceAreas.join(', '))}</p>
          <p style="font-size:0.85rem;margin-bottom:0.4rem;"><strong>Skills:</strong> ${esc(activeTech.skills.join(', '))}</p>
          <p style="font-size:0.85rem;"><strong>Warranty Policy:</strong> ${activeTech.warrantyDays} days on completed repairs</p>
        </article>
      </section>
    </div>
  `;
}

export function bindTechnicianEvents(container: HTMLElement, state: FixMateState): void {
  container.querySelector('#tech-switcher')?.addEventListener('change', (e) => {
    store.setActiveTechnician((e.target as HTMLSelectElement).value);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-tech-advance]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateBookingStage(
        btn.dataset['techAdvance']!,
        btn.dataset['nextStage'] as RepairStage
      );
      showToast('Repair status updated for customer.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-tech-reject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateBookingStage(btn.dataset['techReject']!, 'cancelled');
      showToast('Job declined.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-send-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['sendPart']!;
      const name =
        container.querySelector<HTMLInputElement>(`[data-part-name="${id}"]`)?.value.trim() ||
        'Replacement Spare Part';
      const partCost = Number(
        container.querySelector<HTMLInputElement>(`[data-part-cost="${id}"]`)?.value ?? 350
      );
      const labourCost = Number(
        container.querySelector<HTMLInputElement>(`[data-part-labour="${id}"]`)?.value ?? 150
      );
      const booking = state.bookings.find((b) => b.id === id);
      store.requestSparePartApproval(id, {
        name,
        partCost: Math.max(0, partCost),
        labourCost: Math.max(0, labourCost),
        serviceCharge: booking?.inspectionFee ?? 50,
      });
      showToast('Spare part approval request sent to customer.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-tech-warranty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.resolveWarrantyClaim(btn.dataset['techWarranty']!, 'scheduled');
      showToast('Warranty follow-up scheduled.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-tech-chat-send]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['techChatSend']!;
      const input = container.querySelector<HTMLInputElement>(`[data-tech-chat-input="${id}"]`);
      if (input && input.value.trim()) {
        store.sendChatMessage(id, 'technician', input.value.trim());
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-slot-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.toggleTechnicianSlot(state.activeTechnicianId, btn.dataset['slotToggle']!);
    });
  });
}
