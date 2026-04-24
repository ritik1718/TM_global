import mongoose, { Schema } from "mongoose";

const HospitalDataSchema = new Schema({
    HospCode: {
        type: String,
        required: true,
        unique: true
    },
    hospitalDetails: {
        type: Schema.Types.ObjectId,
        ref: 'Hospitals', // 👈 Reference to `HospForm`
        required: true
    },
    doctors: [{ type: Schema.Types.ObjectId, ref: 'Doctor' }],  // 👈 References to doctors
    customers: [{ type: Schema.Types.ObjectId, ref: 'Customers' }], // 👈 References to customers
    customerDates: [{ type: Schema.Types.ObjectId, ref: 'CustomerDate' }], // 👈 New Reference to CustomerDate
    prescriptions: [{ type: Schema.Types.ObjectId, ref: 'Prescription' }], // 👈 References to prescriptions
    technicians: [{ type: Schema.Types.ObjectId, ref: 'Technician' }], // 👈 References to technician
    receptionists: [{ type: Schema.Types.ObjectId, ref: 'Receptionist' }],
    pharmacists: [{ type: Schema.Types.ObjectId, ref: 'Pharmacist' }], // 👈 References to pharmacist

    createdAt: {
        type: Date,
        default: Date.now
    }
});

const HospitalData = mongoose.models.HospitalData || mongoose.model("HospitalData", HospitalDataSchema);
export default HospitalData;
