import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import Doctor from '@/models/doctors';
import { connectdb } from '@/database/db';

export async function POST(req) {
    try {
        await connectdb();
        const data = await req.json();
        const { doctorId, paymentType = 'half' } = data;

        if (!doctorId) {
            return NextResponse.json({ message: 'Doctor ID is required' }, { status: 400 });
        }

        const doctor = await Doctor.findById(doctorId);
        if (!doctor) {
            return NextResponse.json({ message: 'Doctor not found' }, { status: 404 });
        }

        const fee = doctor.fee;
        if (!fee || fee <= 0) {
            return NextResponse.json({ message: 'Invalid doctor fee' }, { status: 400 });
        }

        // Determine amount based on payment type
        const amountToPay = paymentType === 'full' ? fee : fee / 2;

        // Initialize Razorpay
        const razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });

        // Create Order
        const options = {
            amount: amountToPay * 100, // Amount in paise
            currency: 'INR',
            receipt: `receipt_${Date.now()}`,
        };

        const order = await razorpay.orders.create(options);

        return NextResponse.json({
            message: 'Order created successfully',
            orderId: order.id,
            amount: order.amount,
            currency: order.currency
        }, { status: 200 });

    } catch (error) {
        console.error('Razorpay order creation error:', error);
        return NextResponse.json({ message: 'Failed to create order', error: error.message }, { status: 500 });
    }
}
