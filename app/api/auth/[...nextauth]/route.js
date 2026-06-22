// app/api/auth/[...nextauth]/route.js
import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { connectdb } from '@/database/db';
import { Hospitals } from "@/models/HospForm";
import Doctor from "@/models/doctors";
import { Customers } from '@/models/Customers';
import HospitalData from '@/models/HospitalData';
import Technician from '@/models/technician';
import Receptionist from '@/models/receptionist';
import Pharmacist from '@/models/pharmacist';

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code"
        }
      }
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      console.log("NextAuth SignIn Callback: User signing in:", user.email);
      return true;
    },

    async jwt({ token, user, account, trigger, session }) {
      console.log("NextAuth JWT Callback: Initiated.");
      console.log(`NextAuth JWT Callback: Trigger: ${trigger || 'sign-in'}`);
      console.log(`NextAuth JWT Callback: Token before: ${JSON.stringify(token)}`);

      // ✅ Handle session update (when user selects hospital)
      if (trigger === "update" && session?.hospCode) {
        console.log(`NextAuth JWT Callback: Session update with hospCode: ${session.hospCode}`);
        token.hospCode = session.hospCode;
        
        if (token.email) {
          await connectdb();
          
          const hospital = await Hospitals.findOne({ HospCode: session.hospCode }).select('tier subscription');
          if (hospital) {
            token.tier = hospital.tier || 'tier1';
            token.subscriptionEndDate = hospital.subscription?.endDate ? hospital.subscription.endDate.toISOString() : null;
          }

          const newRole = await determineUserRole(token.email, session.hospCode);
          token.role = newRole;
          console.log(`NextAuth JWT Callback: Role updated: ${newRole}`);
        }
        
        return token;
      }

      // ✅ FRESH LOGIN - Detect initial Google sign-in
      if (user && account?.provider === "google") {
        console.log(`NextAuth JWT Callback: ⚡ FRESH GOOGLE LOGIN for ${user.email}`);
        
        token.email = user.email;
        token.name = user.name;
        token.picture = user.image;
        token.id = user.id || token.sub;

        await connectdb();

        // Check if user has a saved hospCode in localStorage (client-side)
        // Note: We can't access localStorage here, but the client will handle it
        
        // Check environment variable (single hospital mode / tier 5)
        const envHospCode = process.env.NEXT_PUBLIC_TIER5_HOSPCODE;
        
        if (envHospCode) {
          console.log(`NextAuth JWT Callback: Using ENV/Tier5 hospCode: ${envHospCode}`);
          token.hospCode = envHospCode;
          
          const hospital = await Hospitals.findOne({ HospCode: envHospCode }).select('tier subscription');
          if (hospital) {
            token.tier = hospital.tier || 'tier1';
            token.subscriptionEndDate = hospital.subscription?.endDate ? hospital.subscription.endDate.toISOString() : null;
          }

          const userRole = await determineUserRole(user.email, envHospCode);
          token.role = userRole;
          console.log(`NextAuth JWT Callback: Role set: ${userRole}`);
        } else {
          // Multi-hospital mode - check if user exists in any hospital
          const userHospitals = await findUserHospitals(user.email);
          
          if (userHospitals.length === 1) {
            // Auto-assign single hospital
            token.hospCode = userHospitals[0];
            
            const hospital = await Hospitals.findOne({ HospCode: userHospitals[0] }).select('tier subscription');
            if (hospital) {
              token.tier = hospital.tier || 'tier1';
              token.subscriptionEndDate = hospital.subscription?.endDate ? hospital.subscription.endDate.toISOString() : null;
            }

            const userRole = await determineUserRole(user.email, userHospitals[0]);
            token.role = userRole;
            console.log(`NextAuth JWT Callback: Auto-assigned hospital: ${userHospitals[0]}, Role: ${userRole}`);
          } else if (userHospitals.length > 1) {
            // Multiple hospitals - needs selection
            console.log(`NextAuth JWT Callback: User in ${userHospitals.length} hospitals`);
            token.role = 'guest';
            // Don't set hospCode - will be set from localStorage on client
          } else {
            // Not in any hospital
            console.log(`NextAuth JWT Callback: User not in any hospital`);
            token.role = 'guest';
          }
        }
        
        return token;
      }

      // ✅ EXISTING SESSION - Refresh role from database
      const userEmailToLookup = token.email;

      if (!userEmailToLookup) {
        console.warn("NextAuth JWT Callback: No email in token");
        token.role = 'guest';
        return token;
      }

      console.log(`NextAuth JWT Callback: Existing session for: ${userEmailToLookup}`);

      // If token has hospCode, refresh role
      if (token.hospCode) {
        console.log(`NextAuth JWT Callback: Refreshing role for hospCode: ${token.hospCode}`);
        await connectdb();
        
        // Cache tier and subscriptionEndDate if they don't exist in token
        if (!token.tier || token.subscriptionEndDate === undefined) {
           const hospital = await Hospitals.findOne({ HospCode: token.hospCode }).select('tier subscription');
           if (hospital) {
             token.tier = hospital.tier || 'tier1';
             token.subscriptionEndDate = hospital.subscription?.endDate ? hospital.subscription.endDate.toISOString() : null;
           }
        }

        const currentRole = await determineUserRole(userEmailToLookup, token.hospCode);
        
        // ✅ ONLY UPDATE if role changed (prevents infinite loops)
        if (currentRole !== token.role) {
          console.log(`NextAuth JWT Callback: Role changed from ${token.role} to ${currentRole}`);
          token.role = currentRole;
        }
      }
      // No hospCode - check ENV
      else {
        const envHospCode = process.env.NEXT_PUBLIC_TIER5_HOSPCODE;
        
        if (envHospCode) {
          console.log(`NextAuth JWT Callback: Using ENV/Tier5 hospCode: ${envHospCode}`);
          await connectdb();
          const userRole = await determineUserRole(userEmailToLookup, envHospCode);
          token.role = userRole;
          token.hospCode = envHospCode;
        } else {
          console.log("NextAuth JWT Callback: No hospCode set");
          token.role = 'guest';
        }
      }

      // Ensure ID is set
      if (!token.id && token.sub) {
        token.id = token.sub;
      }
      
      console.log(`NextAuth JWT Callback: Final - role: ${token.role}, hospCode: ${token.hospCode || 'NOT SET'}`);
      return token;
    },
    
    async session({ session, token }) {
      console.log("NextAuth Session Callback: Initiated.");
      
      if (token) {
        session.user.role = token.role;
        session.user.hospCode = token.hospCode;
        session.user.id = token.id;
        session.user.email = token.email;
        session.user.name = token.name;
        session.user.image = token.picture || token.image;
        session.user.tier = token.tier;
        session.user.subscriptionEndDate = token.subscriptionEndDate;
        
        console.log(`NextAuth Session Callback: role: ${session.user.role}, hospCode: ${session.user.hospCode || 'NOT SET'}`);
      }
      
      return session;
    }
  },
  events: {
    async signOut({ token }) {
      console.log("NextAuth SignOut Event: User logged out:", token?.email);
    }
  }
};

/**
 * Find all hospitals where user exists
 */
async function findUserHospitals(email) {
  console.log(`findUserHospitals: Finding for ${email}`);
  
  const hospitals = new Set();
  
  try {
    const [adminHospitals, doctors, technicians, receptionists, pharmacists, allHospitals] = await Promise.all([
      Hospitals.find({ email }).select('HospCode'),
      Doctor.find({ email }).select('HospCode'),
      Technician.find({ email }).select('HospCode'),
      Receptionist.find({ email }).select('HospCode'),
      Pharmacist.find({ email }).select('HospCode'),
      HospitalData.find().populate({ path: 'customers', match: { email } })
    ]);
    
    adminHospitals.forEach(h => hospitals.add(h.HospCode));
    doctors.forEach(d => d.HospCode && hospitals.add(d.HospCode));
    technicians.forEach(t => t.HospCode && hospitals.add(t.HospCode));
    receptionists.forEach(r => r.HospCode && hospitals.add(r.HospCode));
    pharmacists.forEach(ph => ph.HospCode && hospitals.add(ph.HospCode));
    
    // Add hospitals where the user is a patient
    allHospitals.forEach(h => {
      if (h.customers && h.customers.length > 0 && h.HospCode) {
        hospitals.add(h.HospCode);
      }
    });
    
    const hospitalArray = Array.from(hospitals);
    console.log(`findUserHospitals: Found ${hospitalArray.length} hospital(s)`);
    return hospitalArray;
  } catch (error) {
    console.error("findUserHospitals: Error:", error);
    return [];
  }
}

/**
 * Determine user role based on email and hospCode
 */
async function determineUserRole(email, hospCode) {
  console.log(`determineUserRole: Checking ${email} in ${hospCode}`);
  
  if (!hospCode || !email) {
    return 'guest';
  }

  try {
    // Check Admin
    const isAdmin = await Hospitals.findOne({ HospCode: hospCode, email });
    if (isAdmin) {
      console.log(`determineUserRole: ADMIN`);
      return 'admin';
    }

    // Check Doctor
    const hospitalData = await HospitalData.findOne({ HospCode: hospCode }).populate('doctors');
    if (hospitalData?.doctors) {
      const isDoctor = hospitalData.doctors.find(doc => doc.email === email);
      if (isDoctor) {
        console.log(`determineUserRole: DOCTOR`);
        return 'doctor';
      }
    }

    // Check Technician
    const isTechnician = await Technician.findOne({ HospCode: hospCode, email });
    if (isTechnician) {
      console.log(`determineUserRole: TECHNICIAN`);
      return 'technician';
    }

    // Check Receptionist
    const isReceptionist = await Receptionist.findOne({ HospCode: hospCode, email });
    if (isReceptionist) {
      console.log(`determineUserRole: RECEPTIONIST`);
      return 'receptionist';
    }

    // Check Pharmacist
    const isPharmacist = await Pharmacist.findOne({ HospCode: hospCode, email });
    if (isPharmacist) {
      console.log(`determineUserRole: PHARMACIST`);
      return 'pharmacist';
    }

    // Check Patient
    const hospitalForPatient = await HospitalData.findOne({ HospCode: hospCode }).populate('customers');
    if (hospitalForPatient?.customers) {
      const isPatient = hospitalForPatient.customers.find(cust => cust.email === email);
      if (isPatient) {
        console.log(`determineUserRole: PATIENT`);
        return 'patient';
      }
    }

    console.log(`determineUserRole: GUEST (not found)`);
    return 'guest';
    
  } catch (error) {
    console.error("determineUserRole: ERROR:", error);
    return 'guest';
  }
}

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
