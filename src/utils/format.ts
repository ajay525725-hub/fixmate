import type { RepairStage } from '../types/fixmate';

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message: string): void {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const pill = document.createElement('div');
  pill.className = 'toast-pill';
  pill.textContent = message;
  root.appendChild(pill);
  window.setTimeout(() => {
    pill.remove();
  }, 3200);
}

export function openModal(title: string, bodyHtml: string): void {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" id="active-modal-backdrop" role="dialog" aria-modal="true">
      <div class="modal-panel">
        <div class="modal-head">
          <h3 style="font-size:1.15rem;font-weight:700;">${esc(title)}</h3>
          <button type="button" class="btn btn-secondary btn-sm" id="modal-close-btn">Close</button>
        </div>
        <div>${bodyHtml}</div>
      </div>
    </div>
  `;

  const backdrop = document.getElementById('active-modal-backdrop');
  const closeBtn = document.getElementById('modal-close-btn');
  closeBtn?.addEventListener('click', closeModal);
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
}

export function closeModal(): void {
  const root = document.getElementById('modal-root');
  if (root) {
    root.innerHTML = '';
  }
}

export const STAGE_SEQUENCE: { key: RepairStage; label: string }[] = [
  { key: 'accepted', label: 'Request accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'on_the_way', label: 'On the way' },
  { key: 'arrived', label: 'Arrived' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
];

export function stageBadge(stage: RepairStage): { text: string; cls: string } {
  switch (stage) {
    case 'pending_acceptance':
      return { text: 'Awaiting Technician', cls: 'badge-amber' };
    case 'accepted':
      return { text: 'Request Accepted', cls: 'badge-blue' };
    case 'preparing':
      return { text: 'Technician Preparing', cls: 'badge-blue' };
    case 'on_the_way':
      return { text: 'Technician On The Way', cls: 'badge-orange' };
    case 'arrived':
      return { text: 'Technician Arrived', cls: 'badge-orange' };
    case 'in_progress':
      return { text: 'Repair In Progress', cls: 'badge-orange' };
    case 'completed':
      return { text: 'Repair Completed', cls: 'badge-green' };
    case 'cancelled':
      return { text: 'Cancelled', cls: 'badge-red' };
  }
}
