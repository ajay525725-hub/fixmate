import './styles/main.css';
import { store } from './state/store';
import type { ApplianceId, NavTab, ServiceMode } from './types/fixmate';
import { wrenchIcon } from './utils/icons';
import { bindAdminEvents, renderAdminView } from './views/adminView';
import {
  bindBookEvents,
  createDefaultDraft,
  renderBookView,
  type BookingDraft,
} from './views/bookView';
import {
  bindCustomerEvents,
  renderCustomerView,
  type CustomerSubTab,
} from './views/customerView';
import { bindHomeEvents, renderHomeView } from './views/homeView';
import { bindTechnicianEvents, renderTechnicianView } from './views/technicianView';

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'my-services', label: 'My services' },
  { id: 'technician', label: 'Technician' },
  { id: 'admin', label: 'Admin' },
  { id: 'book', label: 'Book repair' },
];

let bookingDraft: BookingDraft = createDefaultDraft(store.getState());
let customerSubTab: CustomerSubTab = 'bookings';

function startBookingFor(applianceId: ApplianceId, mode: ServiceMode = 'normal'): void {
  const state = store.getState();
  const app = state.appliances.find((a) => a.id === applianceId);
  bookingDraft = {
    ...bookingDraft,
    applianceId,
    brandModel: app?.popularBrands[0] ?? bookingDraft.brandModel,
    problemDescription: app?.commonIssues[0] ?? bookingDraft.problemDescription,
    serviceMode: mode,
    compareIds: [],
  };
  store.setTab('book');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const state = store.getState();
  const unreadNotifications = state.notifications.filter((n) => !n.read).length;

  let bodyHtml = '';
  if (state.activeTab === 'home') {
    bodyHtml = renderHomeView(state);
  } else if (state.activeTab === 'book') {
    bodyHtml = renderBookView(state, bookingDraft);
  } else if (state.activeTab === 'my-services') {
    bodyHtml = renderCustomerView(state, customerSubTab, (appId) => startBookingFor(appId, 'normal'));
  } else if (state.activeTab === 'technician') {
    bodyHtml = renderTechnicianView(state);
  } else if (state.activeTab === 'admin') {
    bodyHtml = renderAdminView(state);
  }

  root.innerHTML = `
    <header class="site-header">
      <div class="container nav-bar">
        <button type="button" class="brand-btn" data-nav="home">
          <span class="brand-icon">${wrenchIcon(17)}</span>
          <span>FixMate</span>
        </button>

        <nav class="nav-links" aria-label="Primary navigation">
          ${NAV_ITEMS.map((item) => {
            const badge =
              item.id === 'my-services' && unreadNotifications > 0
                ? `<span class="nav-badge">${unreadNotifications}</span>`
                : '';
            return `
              <button
                type="button"
                class="nav-pill ${state.activeTab === item.id ? 'is-active' : ''}"
                data-nav="${item.id}"
              >
                <span>${item.label}</span>
                ${badge}
              </button>
            `;
          }).join('')}
        </nav>
      </div>
    </header>

    <main class="container page-shell" id="page-content">
      ${bodyHtml}
    </main>

    <footer class="site-footer">
      <div class="container footer-row">
        <span><strong>FixMate</strong> &mdash; Smart Home Appliance Repair &amp; Technician Recommendation Platform</span>
        <span>Verified Technicians &middot; Transparent Estimates &middot; Rule-Based Maintenance</span>
      </div>
    </footer>
  `;

  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset['nav'] as NavTab;
      store.setTab(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const pageEl = document.getElementById('page-content');
  if (!pageEl) return;

  if (state.activeTab === 'home') {
    bindHomeEvents(pageEl, {
      onStartBooking: startBookingFor,
      onOpenMyServices: () => {
        customerSubTab = 'history';
        store.setTab('my-services');
      },
    });
  } else if (state.activeTab === 'book') {
    bindBookEvents(
      pageEl,
      state,
      bookingDraft,
      (nextDraft) => {
        bookingDraft = nextDraft;
        renderApp();
      },
      () => {
        customerSubTab = 'bookings';
        renderApp();
      }
    );
  } else if (state.activeTab === 'my-services') {
    bindCustomerEvents(
      pageEl,
      state,
      (nextSubTab) => {
        customerSubTab = nextSubTab;
        renderApp();
      },
      (appId) => startBookingFor(appId, 'normal')
    );
  } else if (state.activeTab === 'technician') {
    bindTechnicianEvents(pageEl, state);
  } else if (state.activeTab === 'admin') {
    bindAdminEvents(pageEl, state);
  }
}

store.subscribe(() => renderApp());
renderApp();
