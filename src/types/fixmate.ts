export type NavTab = 'home' | 'my-services' | 'technician' | 'admin' | 'book';

export type ApplianceId =
  | 'mixer-grinder'
  | 'washing-machine'
  | 'refrigerator'
  | 'television'
  | 'fan'
  | 'microwave'
  | 'air-conditioner'
  | 'water-purifier';

export type ServiceMode = 'normal' | 'emergency';

export type VerificationStatus = 'verified' | 'pending' | 'suspended';

export type RepairStage =
  | 'pending_acceptance'
  | 'accepted'
  | 'preparing'
  | 'on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ApplianceCategory {
  id: ApplianceId;
  name: string;
  shortDesc: string;
  popularBrands: string[];
  commonIssues: string[];
  inspectionFee: number;
  baseLabour: number;
  partsMin: number;
  partsMax: number;
  emergencySurcharge: number;
  maintenanceIntervalMonths: number;
  defaultWarrantyDays: number;
}

export interface RankingWeights {
  price: number;
  rating: number;
  distance: number;
  experience: number;
  expertise: number;
  availability: number;
  completedJobs: number;
  successRate: number;
  responseTime: number;
}

export interface TechnicianReview {
  id: string;
  customerName: string;
  applianceName: string;
  rating: number;
  comment: string;
  date: string;
}

export interface TechnicianProfile {
  id: string;
  name: string;
  initials: string;
  accentColor: string;
  phone: string;
  area: string;
  serviceAreas: string[];
  skills: string[];
  appliances: ApplianceId[];
  expertiseByAppliance: Partial<Record<ApplianceId, number>>;
  experienceYears: number;
  baseVisitPrice: number;
  rating: number;
  completedJobs: number;
  successRate: number; // percentage 0-100
  responseMinutes: number;
  availabilityMinutes: number; // 0 = Now
  availableSlots: string[];
  verificationStatus: VerificationStatus;
  idDocumentNumber: string;
  warrantyDays: number;
  totalEarnings: number;
  reviews: TechnicianReview[];
}

export interface RankedTechnician {
  technician: TechnicianProfile;
  distanceKm: number;
  estimatedQuote: number;
  matchScore: number; // 0-100
  breakdown: {
    factor: keyof RankingWeights;
    label: string;
    rawValue: string;
    normalizedScore: number;
    weightPercent: number;
  }[];
  recommendationReason: string;
}

export interface SparePartCharge {
  id: string;
  name: string;
  partCost: number;
  labourCost: number;
  serviceCharge: number;
  status: 'pending_approval' | 'approved' | 'rejected';
  requestedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'technician';
  senderName: string;
  text: string;
  timestamp: string;
  attachmentLabel?: string;
}

export interface PaymentRecord {
  transactionId: string;
  method: 'UPI' | 'Card' | 'NetBanking';
  amount: number;
  status: 'paid';
  paidAt: string;
}

export interface WarrantyClaim {
  id: string;
  requestedAt: string;
  reason: string;
  status: 'open' | 'scheduled' | 'resolved';
}

export interface ServiceBooking {
  id: string;
  customerId: string;
  customerName: string;
  applianceId: ApplianceId;
  applianceName: string;
  brandModel: string;
  problemDescription: string;
  mediaAttachments: string[];
  area: string;
  address: string;
  searchRadiusKm: number;
  serviceMode: ServiceMode;
  scheduledSlot: string;
  technicianId: string;
  technicianName: string;
  matchScoreAtBooking: number;
  stage: RepairStage;
  estimatedTotalMin: number;
  estimatedTotalMax: number;
  inspectionFee: number;
  baseLabour: number;
  emergencyFee: number;
  sparePartUpdate: SparePartCharge | null;
  chat: ChatMessage[];
  payment: PaymentRecord | null;
  ratingGiven: number | null;
  reviewComment: string | null;
  warrantyDays: number;
  warrantyExpiresAt: string | null;
  warrantyClaim: WarrantyClaim | null;
  createdAt: string;
  completedAt: string | null;
}

export interface HistoricalServiceRecord {
  id: string;
  applianceId: ApplianceId;
  applianceName: string;
  summary: string;
  totalCost: number;
  serviceDate: string; // YYYY-MM-DD
  technicianName: string;
}

export interface MaintenanceAlert {
  id: string;
  applianceId: ApplianceId;
  applianceName: string;
  lastServicedDate: string;
  monthsElapsed: number;
  recommendedIntervalMonths: number;
  urgency: 'due_soon' | 'overdue';
  message: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  bookingId?: string;
  category: 'booking' | 'status' | 'payment' | 'warranty' | 'maintenance';
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  addresses: {
    id: string;
    label: string;
    area: string;
    fullAddress: string;
  }[];
  activeAddressId: string;
}

export interface ComplaintItem {
  id: string;
  bookingId: string;
  customerName: string;
  technicianName: string;
  subject: string;
  status: 'open' | 'investigating' | 'resolved';
  createdAt: string;
}

export interface FixMateState {
  activeTab: NavTab;
  activeTechnicianId: string;
  customer: CustomerProfile;
  appliances: ApplianceCategory[];
  rankingWeights: RankingWeights;
  technicians: TechnicianProfile[];
  bookings: ServiceBooking[];
  history: HistoricalServiceRecord[];
  notifications: AppNotification[];
  complaints: ComplaintItem[];
}
