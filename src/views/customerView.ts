import { computeMaintenanceAlerts } from '../engine/maintenance';
import { getBookingTotalAmount } from '../engine/recommendation';
import { store } from '../state/store';
import type { ApplianceId, FixMateState, PaymentRecord, ServiceBooking } from '../types/fixmate';
import { esc, openModal, showToast, stageBadge, STAGE_SEQUENCE } from '../utils/format';

export type CustomerSubTab = 'bookings' | 'history' | 'notifications';

export function renderCustomerView(
  state: FixMateState,
  subTab: CustomerSubTab,
  onBookMaintenance: (applianceId: ApplianceId) => void
): string {
  void onBookMaintenance;
  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const alerts = computeMaintenanceAlerts(state.history, state.appliances, new Date('2026-12-10'));

  return `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.65rem;">My Services &amp; Customer Dashboard</h1>
        <p class="section-sub">Signed in as <strong>${esc(state.customer.name)}</strong> &middot; ${esc(state.customer.phone)}</p>
      </div>
      <div class="subtabs" style="margin-bottom:0;">
        <button type="button" class="subtab-btn ${subTab === 'bookings' ? 'is-active' : ''}" data-cust-tab="bookings">
          Active &amp; Recent (${state.bookings.length})
        </button>
        <button type="button" class="subtab-btn ${subTab === 'history' ? 'is-active' : ''}" data-cust-tab="history">
          History &amp; Maintenance
        </button>
        <button type="button" class="subtab-btn ${subTab === 'notifications' ? 'is-active' : ''}" data-cust-tab="notifications">
          Notifications ${unreadCount > 0 ? `<span class="nav-badge">${unreadCount}</span>` : ''}
        </button>
      </div>
    </div>

    ${
      subTab === 'bookings'
        ? renderBookingsTab(state.bookings)
        : subTab === 'history'
          ? renderHistoryTab(state, alerts)
          : renderNotificationsTab(state)
    }
  `;
}

function renderBookingsTab(bookings: readonly ServiceBooking[]): string {
  if (bookings.length === 0) {
    return `<div class="card card-padded"><p>No repair bookings yet. Click <strong>Book repair</strong> to get started.</p></div>`;
  }

  return `
    <div style="display:grid;gap:1.25rem;">
      ${bookings.map((b) => renderBookingCard(b)).join('')}
    </div>
  `;
}

function renderBookingCard(b: ServiceBooking): string {
  const badge = stageBadge(b.stage);
  const currentIdx = STAGE_SEQUENCE.findIndex((s) => s.key === b.stage);
  const finalAmount = getBookingTotalAmount(b);

  return `
    <article class="card card-padded">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;">
        <div>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <span class="mono" style="font-size:0.8rem;color:var(--text-muted);">${esc(b.id)}</span>
            <span class="badge ${badge.cls}">${esc(badge.text)}</span>
            ${
              b.serviceMode === 'emergency'
                ? `<span class="badge badge-red">Emergency</span>`
                : `<span class="badge badge-neutral">${esc(b.scheduledSlot)}</span>`
            }
          </div>
          <h2 style="font-size:1.18rem;font-weight:700;margin-top:0.35rem;">
            ${esc(b.applianceName)} &mdash; ${esc(b.brandModel)}
          </h2>
          <p style="font-size:0.86rem;color:var(--text-secondary);margin-top:0.2rem;">
            ${esc(b.problemDescription)}
          </p>
          <p style="font-size:0.8rem;color:var(--text-muted);margin-top:0.25rem;">
            Technician: <strong>${esc(b.technicianName)}</strong> (${b.matchScoreAtBooking}% Match) &middot; ${esc(b.area)}
          </p>
        </div>

        <div style="text-align:right;">
          <div style="font-size:0.74rem;color:var(--text-muted);">
            ${b.stage === 'completed' ? 'Final Bill' : 'Estimated Range'}
          </div>
          <div class="mono" style="font-size:1.2rem;font-weight:700;color:var(--accent);">
            ${
              b.stage === 'completed'
                ? `&#8377;${finalAmount}`
                : `&#8377;${b.estimatedTotalMin}&ndash;&#8377;${b.estimatedTotalMax}`
            }
          </div>
        </div>
      </div>

      ${
        b.stage !== 'cancelled'
          ? `
        <div class="stage-track">
          ${STAGE_SEQUENCE.map((step, idx) => {
            const cls =
              currentIdx > idx || b.stage === 'completed'
                ? 'is-done'
                : currentIdx === idx
                  ? 'is-current'
                  : '';
            return `<div class="stage-step ${cls}">${esc(step.label)}</div>`;
          }).join('')}
        </div>
      `
          : ''
      }

      ${
        b.sparePartUpdate
          ? `
        <div style="padding:0.95rem;border-radius:12px;border:1px solid var(--accent-border);background:var(--accent-soft);margin-bottom:1rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">
            <div>
              <span class="badge ${
                b.sparePartUpdate.status === 'pending_approval'
                  ? 'badge-amber'
                  : b.sparePartUpdate.status === 'approved'
                    ? 'badge-green'
                    : 'badge-red'
              }">
                Spare Part: ${
                  b.sparePartUpdate.status === 'pending_approval'
                    ? 'Customer Approval Required'
                    : b.sparePartUpdate.status === 'approved'
                      ? 'Approved'
                      : 'Declined'
                }
              </span>
              <p style="font-size:0.88rem;margin-top:0.4rem;">
                <strong>${esc(b.sparePartUpdate.name)}</strong> &mdash;
                Part: &#8377;${b.sparePartUpdate.partCost} + Labour: &#8377;${b.sparePartUpdate.labourCost} + Service: &#8377;${b.sparePartUpdate.serviceCharge}
                = <strong class="mono">&#8377;${b.sparePartUpdate.partCost + b.sparePartUpdate.labourCost + b.sparePartUpdate.serviceCharge}</strong>
              </p>
            </div>
            ${
              b.sparePartUpdate.status === 'pending_approval'
                ? `
              <div style="display:flex;gap:0.5rem;">
                <button type="button" class="btn btn-success btn-sm" data-part-approve="${esc(b.id)}">Approve &#8377;${b.sparePartUpdate.partCost}</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-part-reject="${esc(b.id)}">Decline</button>
              </div>
            `
                : ''
            }
          </div>
        </div>
      `
          : ''
      }

      <div class="grid-2" style="align-items:start;">
        <div class="chat-box">
          <div style="font-size:0.8rem;font-weight:700;display:flex;justify-content:space-between;">
            <span>Customer &ndash; Technician Chat</span>
            <span style="color:var(--text-muted);font-weight:500;">Synced live</span>
          </div>
          <div class="chat-messages">
            ${b.chat
              .map(
                (m) => `
                <div class="chat-bubble ${m.sender === 'customer' ? 'is-customer' : 'is-technician'}">
                  <div>${esc(m.text)}</div>
                  <div class="chat-meta">${esc(m.senderName)} &middot; ${esc(m.timestamp)}</div>
                </div>
              `
              )
              .join('')}
          </div>
          <div class="chat-input-row">
            <input class="input" type="text" placeholder="Message ${esc(b.technicianName)}..." data-chat-input="${esc(b.id)}" />
            <button type="button" class="btn btn-primary btn-sm" data-chat-send="${esc(b.id)}">Send</button>
          </div>
        </div>

        <div style="display:grid;gap:0.75rem;">
          ${
            b.stage === 'completed'
              ? `
            <div style="padding:1rem;border-radius:12px;border:1px solid var(--border);background:var(--bg-subtle);display:grid;gap:0.65rem;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                <strong style="font-size:0.9rem;">Invoice, Payment &amp; Warranty</strong>
                <span class="badge badge-green">${b.warrantyDays}-Day Service Warranty</span>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                <button type="button" class="btn btn-secondary btn-sm" data-open-invoice="${esc(b.id)}">View / Download Invoice</button>
                ${
                  !b.payment
                    ? `<button type="button" class="btn btn-primary btn-sm" data-open-pay="${esc(b.id)}">Pay &#8377;${finalAmount} Online</button>`
                    : `<span class="badge badge-green">Paid via ${esc(b.payment.method)} (${esc(b.payment.transactionId)})</span>`
                }
              </div>

              ${
                b.payment && !b.ratingGiven
                  ? `
                <div style="border-top:1px solid var(--border);padding-top:0.65rem;display:grid;gap:0.45rem;">
                  <strong style="font-size:0.84rem;">Rate &amp; Review ${esc(b.technicianName)}</strong>
                  <div style="display:flex;gap:0.5rem;">
                    <select class="select" data-review-stars="${esc(b.id)}" style="max-width:130px;">
                      <option value="5">5 &#9733; Excellent</option>
                      <option value="4">4 &#9733; Good</option>
                      <option value="3">3 &#9733; Average</option>
                      <option value="2">2 &#9733; Poor</option>
                    </select>
                    <input class="input" type="text" placeholder="Share feedback..." data-review-text="${esc(b.id)}" />
                    <button type="button" class="btn btn-primary btn-sm" data-submit-review="${esc(b.id)}">Submit</button>
                  </div>
                </div>
              `
                  : b.ratingGiven
                    ? `<p style="font-size:0.82rem;color:var(--text-secondary);">Your Rating: <strong>${'&#9733;'.repeat(b.ratingGiven)}</strong> &mdash; "${esc(b.reviewComment)}"</p>`
                    : ''
              }

              ${
                b.payment
                  ? b.warrantyClaim
                    ? `<span class="badge badge-amber">Warranty Follow-up (${esc(b.warrantyClaim.status)}): ${esc(b.warrantyClaim.reason)}</span>`
                    : `<button type="button" class="btn btn-danger-outline btn-sm" data-warranty-claim="${esc(b.id)}">Request Warranty Follow-up</button>`
                  : ''
              }
            </div>
          `
              : `
            <div style="padding:1rem;border-radius:12px;border:1px solid var(--border);background:var(--bg-subtle);">
              <strong style="font-size:0.88rem;">Doorstep Service Details</strong>
              <p style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.35rem;">
                Address: ${esc(b.address)}
              </p>
              <p style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.25rem;">
                Switch to the <strong>Technician</strong> tab in the top navigation to advance live status stages or send a spare-part quote!
              </p>
            </div>
          `
          }
        </div>
      </div>
    </article>
  `;
}

function renderHistoryTab(
  state: FixMateState,
  alerts: ReturnType<typeof computeMaintenanceAlerts>
): string {
  return `
    <div style="display:grid;gap:1.5rem;">
      ${
        alerts.length > 0
          ? `
        <section class="card card-padded">
          <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.75rem;">Predictive Maintenance Alerts (Interval-Based)</h2>
          <div class="grid-2">
            ${alerts
              .map(
                (a) => `
              <div style="padding:0.85rem;border-radius:12px;border:1px solid var(--border);background:var(--bg-subtle);display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
                <div>
                  <span class="badge ${a.urgency === 'overdue' ? 'badge-red' : 'badge-amber'}">${a.monthsElapsed} mo since last service</span>
                  <p style="font-size:0.84rem;margin-top:0.35rem;">${esc(a.message)}</p>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-maint-book="${esc(a.applianceId)}">Schedule</button>
              </div>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : ''
      }

      <section class="card card-padded">
        <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:0.85rem;">My Service History</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Appliance</th>
                <th>Work Summary</th>
                <th>Technician</th>
                <th>Amount Paid</th>
              </tr>
            </thead>
            <tbody>
              ${state.history
                .map(
                  (h) => `
                <tr>
                  <td class="mono">${esc(h.serviceDate)}</td>
                  <td><strong>${esc(h.applianceName)}</strong></td>
                  <td>${esc(h.summary)}</td>
                  <td>${esc(h.technicianName)}</td>
                  <td class="mono"><strong>&#8377;${h.totalCost}</strong></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderNotificationsTab(state: FixMateState): string {
  return `
    <section class="card card-padded">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <h2 style="font-size:1.05rem;font-weight:700;">Smart Notifications</h2>
        <button type="button" class="btn btn-secondary btn-sm" id="mark-all-notifs-btn">Mark All Read</button>
      </div>
      <div style="display:grid;gap:0.65rem;">
        ${state.notifications
          .map(
            (n) => `
          <div style="padding:0.8rem 0.95rem;border-radius:12px;border:1px solid var(--border);background:${n.read ? 'var(--bg-surface)' : 'var(--accent-soft)'};display:flex;justify-content:space-between;gap:1rem;">
            <div>
              <strong style="font-size:0.9rem;">${esc(n.title)}</strong>
              <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0.15rem;">${esc(n.body)}</p>
            </div>
            <span style="font-size:0.75rem;color:var(--text-muted);white-space:nowrap;">${esc(n.timestamp)}</span>
          </div>
        `
          )
          .join('')}
      </div>
    </section>
  `;
}

export function bindCustomerEvents(
  container: HTMLElement,
  state: FixMateState,
  onSubTabChange: (tab: CustomerSubTab) => void,
  onBookMaintenance: (applianceId: ApplianceId) => void
): void {
  container.querySelectorAll<HTMLButtonElement>('[data-cust-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSubTabChange(btn.dataset['custTab'] as CustomerSubTab);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-part-approve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.respondToSparePart(btn.dataset['partApprove']!, 'approved');
      showToast('Spare part estimate approved. Technician notified.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-part-reject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.respondToSparePart(btn.dataset['partReject']!, 'rejected');
      showToast('Spare part estimate declined.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-chat-send]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['chatSend']!;
      const input = container.querySelector<HTMLInputElement>(`[data-chat-input="${id}"]`);
      if (input && input.value.trim()) {
        store.sendChatMessage(id, 'customer', input.value.trim());
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-open-invoice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = state.bookings.find((x) => x.id === btn.dataset['openInvoice']);
      if (!b) return;
      const total = getBookingTotalAmount(b);
      const partCost = b.sparePartUpdate?.status === 'approved' ? b.sparePartUpdate.partCost : 0;
      const labour = b.sparePartUpdate?.status === 'approved' ? b.sparePartUpdate.labourCost : b.baseLabour;
      const service = b.sparePartUpdate?.status === 'approved' ? b.sparePartUpdate.serviceCharge : b.inspectionFee;

      openModal(
        `FIXMATE SERVICE INVOICE — ${b.id}`,
        `
        <div style="display:grid;gap:0.85rem;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;font-size:0.86rem;">
            <div><strong>Customer:</strong> ${esc(b.customerName)}<br/><strong>Address:</strong> ${esc(b.address)}</div>
            <div><strong>Technician:</strong> ${esc(b.technicianName)}<br/><strong>Warranty:</strong> ${b.warrantyDays} Days (until ${esc(b.warrantyExpiresAt ?? 'Active')})</div>
          </div>
          <div class="estimate-box">
            <div class="estimate-line"><span>Appliance</span><span>${esc(b.applianceName)} (${esc(b.brandModel)})</span></div>
            <div class="estimate-line"><span>${esc(b.sparePartUpdate?.status === 'approved' ? b.sparePartUpdate.name : 'Diagnostic & Repair')}</span><span class="mono">&#8377;${partCost}</span></div>
            <div class="estimate-line"><span>Labour Charge</span><span class="mono">&#8377;${labour}</span></div>
            <div class="estimate-line"><span>Service / Inspection Charge</span><span class="mono">&#8377;${service}</span></div>
            ${b.emergencyFee > 0 ? `<div class="estimate-line"><span>Emergency Fee</span><span class="mono">&#8377;${b.emergencyFee}</span></div>` : ''}
            <div class="estimate-total"><span>Total Amount</span><span class="mono" style="color:var(--accent);">&#8377;${total}</span></div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="badge ${b.payment ? 'badge-green' : 'badge-amber'}">${b.payment ? `Paid (${b.payment.transactionId})` : 'Payment Pending'}</span>
            <button type="button" class="btn btn-primary btn-sm" id="print-invoice-btn">Print / Save PDF</button>
          </div>
        </div>
      `
      );
      document.getElementById('print-invoice-btn')?.addEventListener('click', () => window.print());
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-open-pay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = state.bookings.find((x) => x.id === btn.dataset['openPay']);
      if (!b) return;
      const amount = getBookingTotalAmount(b);
      openModal(
        `Online Payment — ${b.id}`,
        `
        <div style="display:grid;gap:1rem;">
          <p style="font-size:0.9rem;">Pay <strong class="mono">&#8377;${amount}</strong> for <strong>${esc(b.applianceName)}</strong> repair by <strong>${esc(b.technicianName)}</strong>.</p>
          <div class="field">
            <label class="field-label" for="pay-method-select">Payment Method</label>
            <select class="select" id="pay-method-select">
              <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
              <option value="Card">Debit / Credit Card</option>
              <option value="NetBanking">NetBanking</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary" id="confirm-pay-btn">Confirm Payment &#8377;${amount}</button>
        </div>
      `
      );
      document.getElementById('confirm-pay-btn')?.addEventListener('click', () => {
        const method = (document.getElementById('pay-method-select') as HTMLSelectElement)
          .value as PaymentRecord['method'];
        store.payForBooking(b.id, method, amount);
        document.getElementById('modal-close-btn')?.click();
        showToast(`Payment of ₹${amount} confirmed!`);
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-submit-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['submitReview']!;
      const stars = Number(
        container.querySelector<HTMLSelectElement>(`[data-review-stars="${id}"]`)?.value ?? 5
      );
      const comment =
        container.querySelector<HTMLInputElement>(`[data-review-text="${id}"]`)?.value ?? '';
      store.submitReview(id, stars, comment);
      showToast('Thank you! Rating added to technician profile.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-warranty-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['warrantyClaim']!;
      store.requestWarrantyFollowUp(id, 'Recurring symptom reported within active warranty window.');
      showToast('Warranty follow-up service requested.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-maint-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onBookMaintenance(btn.dataset['maintBook'] as ApplianceId);
    });
  });

  container.querySelector('#mark-all-notifs-btn')?.addEventListener('click', () => {
    store.markAllNotificationsRead();
    showToast('All notifications marked read.');
  });
}
