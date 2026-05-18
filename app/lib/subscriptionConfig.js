// app/lib/subscriptionConfig.js

export const TIER_LIMITS = {
  tier1: {
    maxDoctors: 2,
    maxTechnicians: 0,
    maxReceptionists: 0,
    maxPharmacists: 0,
    maxCustomers: 80,
  },
  tier2: {
    maxDoctors: 4,
    maxTechnicians: 2,
    maxReceptionists: 2,
    maxPharmacists: 2,
    maxCustomers: 500,
  },
  tier3: {
    maxDoctors: 10,
    maxTechnicians: 3,
    maxReceptionists: 3,
    maxPharmacists: 3,
    maxCustomers: 1000,
  },
  tier4: {
    maxDoctors: 50,
    maxTechnicians: 8,
    maxReceptionists: 8,
    maxPharmacists: 8,
    maxCustomers: 5000,
  },
  tier5: {
    maxDoctors: 100,
    maxTechnicians: 20,
    maxReceptionists: 20,
    maxPharmacists: 20,
    maxCustomers: 10000,
  }
};

/**
 * Checks if a hospital has an active subscription.
 * Since isSubscribed is a virtual, this helper handles cases where
 * the virtual might not be populated or the model structure differs.
 */
export const checkIsSubscribed = (hospital) => {
  if (!hospital || !hospital.subscription) return false;
  
  // If the virtual is populated (mongoose document), use it
  if (typeof hospital.isSubscribed === 'boolean') {
      return hospital.isSubscribed;
  }
  
  // Fallback if virtual isn't available (e.g., plain lean object)
  if (!hospital.subscription.endDate) return false;
  return new Date() <= new Date(hospital.subscription.endDate);
};
