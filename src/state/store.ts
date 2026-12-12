import { createInitialState } from '../data/seed';
import type {
  ApplianceId,
  ChatMessage,
  ComplaintItem,
  FixMateState,
  NavTab,
  PaymentRecord,
  RankingWeights,
  RepairStage,
  ServiceBooking,
  ServiceMode,
  SparePartCharge,
  VerificationStatus,
} from '../types/fixmate';

const STORAGE_KEY = 'fixmate-app-state-v1';

type Listener = (state: FixMateState) => void;

class FixMateStore {
  private state: FixMateState;
  private listeners = new Set<Listener>();

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): FixMateState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return createInitialState();
      }
      const parsed = JSON.parse(raw) as FixMateState;
      if (!parsed || !Array.isArray(parsed.technicians) || !Array.isArray(parsed.appliances)) {
        return createInitialState();
      }
      return parsed;
    } catch {
      return createInitialState();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota / private mode issues
    }
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  getState(): FixMateState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  resetDemoData(): void {
    this.state = createInitialState();
    this.persist();
  }

  setTab(tab: NavTab): void {
    this.state = { ...this.state, activeTab: tab };
    this.persist();
  }

  setActiveTechnician(techId: string): void {
    this.state = { ...this.state, activeTechnicianId: techId };
    this.persist();
  }

  markAllNotificationsRead(): void {
    this.state = {
      ...this.state,
      notifications: this.state.notifications.map((n) => ({ ...n, read: true })),
    };
    this.persist();
  }

  createBooking(payload: {
    applianceId: ApplianceId;
    brandModel: string;
    problemDescription: string;
    mediaAttachments: string[];
    area: string;
    address: string;
    searchRadiusKm: number;
    serviceMode: ServiceMode;
    scheduledSlot: string;
    technicianId: string;
    matchScoreAtBooking: number;
    estimatedTotalMin: number;
    estimatedTotalMax: number;
    inspectionFee: number;
    baseLabour: number;
    emergencyFee: number;
  }): ServiceBooking {
    const appliance = this.state.appliances.find((a) => a.id === payload.applianceId)!;
    const technician = this.state.technicians.find((t) => t.id === payload.technicianId)!;
    const bookingNumber = 1043 + this.state.bookings.length;
    const id = `FM-2026-${bookingNumber}`;

    const newBooking: ServiceBooking = {
      id,
      customerId: this.state.customer.id,
      customerName: this.state.customer.name,
      applianceId: payload.applianceId,
      applianceName: appliance.name,
      brandModel: payload.brandModel || 'Standard Model',
      problemDescription: payload.problemDescription,
      mediaAttachments: payload.mediaAttachments,
      area: payload.area,
      address: payload.address,
      searchRadiusKm: payload.searchRadiusKm,
      serviceMode: payload.serviceMode,
      scheduledSlot: payload.scheduledSlot,
      technicianId: technician.id,
      technicianName: technician.name,
      matchScoreAtBooking: payload.matchScoreAtBooking,
      stage: 'pending_acceptance',
      estimatedTotalMin: payload.estimatedTotalMin,
      estimatedTotalMax: payload.estimatedTotalMax,
      inspectionFee: payload.inspectionFee,
      baseLabour: payload.baseLabour,
      emergencyFee: payload.emergencyFee,
      sparePartUpdate: null,
      chat: [
        {
          id: `msg-${Date.now()}`,
          sender: 'customer',
          senderName: this.state.customer.name,
          text: `Booked ${appliance.name} (${payload.brandModel || 'Standard'}): ${payload.problemDescription}`,
          timestamp: 'Just now',
        },
      ],
      payment: null,
      ratingGiven: null,
      reviewComment: null,
      warrantyDays: technician.warrantyDays,
      warrantyExpiresAt: null,
      warrantyClaim: null,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      completedAt: null,
    };

    this.state = {
      ...this.state,
      activeTab: 'my-services',
      bookings: [newBooking, ...this.state.bookings],
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: `Booking Created (${id})`,
          body: `Waiting for ${technician.name} to accept your ${appliance.name} request (${payload.scheduledSlot}).`,
          timestamp: 'Just now',
          read: false,
          bookingId: id,
          category: 'booking',
        },
        ...this.state.notifications,
      ],
    };
    this.persist();
    return newBooking;
  }

  updateBookingStage(bookingId: string, nextStage: RepairStage): void {
    const stageLabels: Record<RepairStage, string> = {
      pending_acceptance: 'Pending acceptance',
      accepted: 'Request accepted',
      preparing: 'Technician preparing',
      on_the_way: 'Technician on the way',
      arrived: 'Technician arrived',
      in_progress: 'Repair in progress',
      completed: 'Repair completed',
      cancelled: 'Cancelled',
    };

    let targetBooking: ServiceBooking | undefined;

    const updatedBookings = this.state.bookings.map((b) => {
      if (b.id !== bookingId) return b;
      const isComplete = nextStage === 'completed';
      const warrantyDate = new Date();
      warrantyDate.setDate(warrantyDate.getDate() + b.warrantyDays);

      targetBooking = {
        ...b,
        stage: nextStage,
        completedAt: isComplete ? new Date().toISOString().slice(0, 16).replace('T', ' ') : b.completedAt,
        warrantyExpiresAt: isComplete ? warrantyDate.toISOString().slice(0, 10) : b.warrantyExpiresAt,
      };
      return targetBooking;
    });

    if (!targetBooking) return;

    this.state = {
      ...this.state,
      bookings: updatedBookings,
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: `${targetBooking.applianceName} — ${stageLabels[nextStage]}`,
          body: `${targetBooking.technicianName} updated booking ${bookingId} to "${stageLabels[nextStage]}".`,
          timestamp: 'Just now',
          read: false,
          bookingId,
          category: 'status',
        },
        ...this.state.notifications,
      ],
    };
    this.persist();
  }

  requestSparePartApproval(
    bookingId: string,
    payload: { name: string; partCost: number; labourCost: number; serviceCharge: number }
  ): void {
    const sparePartUpdate: SparePartCharge = {
      id: `sp-${Date.now()}`,
      name: payload.name,
      partCost: payload.partCost,
      labourCost: payload.labourCost,
      serviceCharge: payload.serviceCharge,
      status: 'pending_approval',
      requestedAt: 'Just now',
    };

    const total = payload.partCost + payload.labourCost + payload.serviceCharge;
    let bookingRef: ServiceBooking | undefined;

    this.state = {
      ...this.state,
      bookings: this.state.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        bookingRef = {
          ...b,
          sparePartUpdate,
          chat: [
            ...b.chat,
            {
              id: `msg-${Date.now()}`,
              sender: 'technician',
              senderName: b.technicianName,
              text: `Additional part needed: ${payload.name} (₹${payload.partCost}). Updated total: ₹${total}. Please approve to proceed.`,
              timestamp: 'Just now',
            },
          ],
        };
        return bookingRef;
      }),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: 'Spare Part Approval Required',
          body: `Approve ₹${payload.partCost} for ${payload.name} on booking ${bookingId}.`,
          timestamp: 'Just now',
          read: false,
          bookingId,
          category: 'status',
        },
        ...this.state.notifications,
      ],
    };
    this.persist();
  }

  respondToSparePart(bookingId: string, decision: 'approved' | 'rejected'): void {
    this.state = {
      ...this.state,
      bookings: this.state.bookings.map((b) => {
        if (b.id !== bookingId || !b.sparePartUpdate) return b;
        return {
          ...b,
          sparePartUpdate: { ...b.sparePartUpdate, status: decision },
          chat: [
            ...b.chat,
            {
              id: `msg-${Date.now()}`,
              sender: 'customer',
              senderName: b.customerName,
              text:
                decision === 'approved'
                  ? `Approved additional part "${b.sparePartUpdate.name}" (₹${b.sparePartUpdate.partCost}). Please proceed with the repair.`
                  : `Declined additional part "${b.sparePartUpdate.name}". Please discuss alternatives.`,
              timestamp: 'Just now',
            },
          ],
        };
      }),
    };
    this.persist();
  }

  sendChatMessage(
    bookingId: string,
    sender: 'customer' | 'technician',
    text: string,
    attachmentLabel?: string
  ): void {
    const trimmed = text.trim();
    if (!trimmed) return;

    this.state = {
      ...this.state,
      bookings: this.state.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        const msg: ChatMessage = {
          id: `msg-${Date.now()}`,
          sender,
          senderName: sender === 'customer' ? b.customerName : b.technicianName,
          text: trimmed,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          attachmentLabel,
        };
        return { ...b, chat: [...b.chat, msg] };
      }),
    };
    this.persist();
  }

  payForBooking(bookingId: string, method: PaymentRecord['method'], amount: number): void {
    const txId = `TXN-FM-${Math.floor(100000 + Math.random() * 899999)}`;
    const paidAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let paidBooking: ServiceBooking | undefined;

    const updatedBookings = this.state.bookings.map((b) => {
      if (b.id !== bookingId) return b;
      paidBooking = {
        ...b,
        payment: { transactionId: txId, method, amount, status: 'paid', paidAt },
      };
      return paidBooking;
    });

    if (!paidBooking) return;
    const target = paidBooking;

    const updatedTechs = this.state.technicians.map((t) =>
      t.id === target.technicianId
        ? { ...t, completedJobs: t.completedJobs + 1, totalEarnings: t.totalEarnings + amount }
        : t
    );

    const newHistoryEntry = {
      id: `hist-${Date.now()}`,
      applianceId: target.applianceId,
      applianceName: target.applianceName,
      summary: target.sparePartUpdate?.status === 'approved'
        ? `${target.sparePartUpdate.name} replacement`
        : target.problemDescription.slice(0, 48),
      totalCost: amount,
      serviceDate: new Date().toISOString().slice(0, 10),
      technicianName: target.technicianName,
    };

    this.state = {
      ...this.state,
      bookings: updatedBookings,
      technicians: updatedTechs,
      history: [newHistoryEntry, ...this.state.history],
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: `Payment Confirmed (₹${amount})`,
          body: `Paid via ${method} (${txId}). ${target.warrantyDays}-day service warranty activated!`,
          timestamp: 'Just now',
          read: false,
          bookingId,
          category: 'payment',
        },
        ...this.state.notifications,
      ],
    };
    this.persist();
  }

  submitReview(bookingId: string, rating: number, comment: string): void {
    let reviewed: ServiceBooking | undefined;

    const updatedBookings = this.state.bookings.map((b) => {
      if (b.id !== bookingId) return b;
      reviewed = { ...b, ratingGiven: rating, reviewComment: comment.trim() };
      return reviewed;
    });

    if (!reviewed) return;
    const target = reviewed;

    const updatedTechs = this.state.technicians.map((t) => {
      if (t.id !== target.technicianId) return t;
      const prevTotal = t.rating * Math.max(t.reviews.length + 10, 10);
      const nextRating = Number(((prevTotal + rating) / (Math.max(t.reviews.length + 10, 10) + 1)).toFixed(2));
      return {
        ...t,
        rating: Math.min(5, nextRating),
        reviews: [
          {
            id: `rev-${Date.now()}`,
            customerName: target.customerName,
            applianceName: target.applianceName,
            rating,
            comment: comment.trim() || 'Great doorstep service!',
            date: new Date().toISOString().slice(0, 10),
          },
          ...t.reviews,
        ],
      };
    });

    this.state = {
      ...this.state,
      bookings: updatedBookings,
      technicians: updatedTechs,
    };
    this.persist();
  }

  requestWarrantyFollowUp(bookingId: string, reason: string): void {
    this.state = {
      ...this.state,
      bookings: this.state.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              warrantyClaim: {
                id: `wc-${Date.now()}`,
                requestedAt: new Date().toISOString().slice(0, 10),
                reason: reason.trim() || 'Same issue recurred within warranty period',
                status: 'open',
              },
            }
          : b
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: 'Warranty Follow-Up Requested',
          body: `Follow-up claim logged for booking ${bookingId}. Technician has been notified.`,
          timestamp: 'Just now',
          read: false,
          bookingId,
          category: 'warranty',
        },
        ...this.state.notifications,
      ],
    };
    this.persist();
  }

  resolveWarrantyClaim(bookingId: string, status: 'scheduled' | 'resolved'): void {
    this.state = {
      ...this.state,
      bookings: this.state.bookings.map((b) =>
        b.id === bookingId && b.warrantyClaim
          ? { ...b, warrantyClaim: { ...b.warrantyClaim, status } }
          : b
      ),
    };
    this.persist();
  }

  toggleTechnicianSlot(techId: string, slot: string): void {
    this.state = {
      ...this.state,
      technicians: this.state.technicians.map((t) => {
        if (t.id !== techId) return t;
        const exists = t.availableSlots.includes(slot);
        return {
          ...t,
          availableSlots: exists
            ? t.availableSlots.filter((s) => s !== slot)
            : [...t.availableSlots, slot],
        };
      }),
    };
    this.persist();
  }

  updateRankingWeights(weights: RankingWeights): void {
    this.state = { ...this.state, rankingWeights: { ...weights } };
    this.persist();
  }

  setTechnicianVerification(techId: string, status: VerificationStatus): void {
    this.state = {
      ...this.state,
      technicians: this.state.technicians.map((t) =>
        t.id === techId ? { ...t, verificationStatus: status } : t
      ),
    };
    this.persist();
  }

  updateAppliancePricing(
    applianceId: ApplianceId,
    updates: { inspectionFee: number; baseLabour: number; maintenanceIntervalMonths: number }
  ): void {
    this.state = {
      ...this.state,
      appliances: this.state.appliances.map((a) =>
        a.id === applianceId ? { ...a, ...updates } : a
      ),
    };
    this.persist();
  }

  updateComplaintStatus(complaintId: string, status: ComplaintItem['status']): void {
    this.state = {
      ...this.state,
      complaints: this.state.complaints.map((c) =>
        c.id === complaintId ? { ...c, status } : c
      ),
    };
    this.persist();
  }
}

export const store = new FixMateStore();
