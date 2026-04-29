const prisma = require('../models/prismaClient');
const crypto = require('crypto');

// Config values are pulled from process.env (already loaded in server.js)
const {
    ONEPAY_PAYMENT_URL,
    ONEPAY_MERCHANT_ID,
    ONEPAY_ACCESS_CODE,
    ONEPAY_HASH_KEY,
    ONEPAY_RETURN_URL,
    SUCCESS_REDIRECT,
    FAIL_REDIRECT
} = process.env;

/**
 * Generates the vpc_SecureHash for OnePay
 */
function generateSecureHash(params, secureSecret) {
    const sortedKeys = Object.keys(params).sort();
    
    const hashData = sortedKeys
        .filter(key => 
            key.startsWith('vpc_') && 
            key !== 'vpc_SecureHash' && 
            key !== 'vpc_SecureHashType' && 
            params[key] !== undefined && 
            params[key] !== null
        )
        .map(key => `${key}=${params[key]}`)
        .join('&');

    // console.log('Final Hash String:', hashData);

    // OnePay Domestic (Modern) uses HMAC-SHA256 with Hex-decoded Buffer
    // Hash data must contain RAW values (unencoded)
    const secretBuffer = Buffer.from(secureSecret, 'hex');
    const hmac = crypto.createHmac('sha256', secretBuffer);
    
    return hmac
        .update(hashData)
        .digest('hex')
        .toUpperCase();
}

exports.createPaymentUrl = async (req, res, next) => {
    try {
        const studentId = req.user.id;
        const { courseIds } = req.body;

        if (!courseIds || !Array.isArray(courseIds) || courseIds.length === 0) {
            return res.status(400).json({ success: false, message: 'No courses provided.' });
        }

        const numericCourseIds = courseIds.map(id => parseInt(id));

        // 1. Double-Enrollment Guard
        const existingEnrollments = await prisma.enrollment.findMany({
            where: {
                studentId,
                courseId: { in: numericCourseIds }
            }
        });

        if (existingEnrollments.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'You already own one or more of these courses.' 
            });
        }

        // 2. Calculate Total Amount
        const courses = await prisma.course.findMany({
            where: { id: { in: numericCourseIds } },
            select: { id: true, price: true, title: true }
        });

        if (courses.length !== courseIds.length) {
            return res.status(400).json({ success: false, message: 'One or more invalid course IDs.' });
        }

        const subtotal = courses.reduce((sum, c) => sum + (c.price || 0), 0);
        const tax = subtotal * 0.1;
        const totalAmount = subtotal + tax;
        
        // Convert USD to VND ($1 = 25,000 VND) then multiply by 100 for OnePay
        const VND_CONVERSION_RATE = 25000;
        const vpcAmount = Math.round(totalAmount * VND_CONVERSION_RATE * 100);

        // 3. Create Pending Payment Record
        const orderId = `OP-${Date.now()}`;
        const payment = await prisma.payment.create({
            data: {
                studentId,
                amount: totalAmount,
                status: 'PENDING',
                provider: 'ONEPAY',
                orderId,
                requestId: orderId,
            }
        });

        // Store course IDs temporarily
        await prisma.payment.update({
            where: { id: payment.id },
            data: { payUrl: JSON.stringify(numericCourseIds) }
        });

        // 4. Construct OnePay Parameters
        const params = {
            vpc_Version: '2',
            vpc_Command: 'pay',
            vpc_Merchant: ONEPAY_MERCHANT_ID,
            vpc_AccessCode: ONEPAY_ACCESS_CODE,
            vpc_MerchTxnRef: `BP-${payment.id}-${Date.now()}`,
            vpc_OrderInfo: 'BandPath',
            vpc_Amount: vpcAmount.toString(),
            vpc_ReturnURL: ONEPAY_RETURN_URL,
            vpc_Locale: 'vn',
            vpc_Currency: 'VND',
            vpc_TicketNo: '127.0.0.1',
            vpc_SecureHashType: 'SHA256',
        };

        const secureHash = generateSecureHash(params, ONEPAY_HASH_KEY);
        params.vpc_SecureHash = secureHash;

        const queryString = Object.keys(params)
            .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
            .join('&');
        
        const redirectUrl = `${ONEPAY_PAYMENT_URL}?${queryString}`;

        return res.json({ success: true, redirectUrl });

    } catch (error) {
        console.error('OnePay Create Payment Error:', error);
        next(error);
    }
};

exports.handleCallback = async (req, res, next) => {
    try {
        const params = req.query;
        const secureHashReceived = params.vpc_SecureHash;
        
        const { vpc_SecureHash, ...verifyParams } = params;
        const calculatedHash = generateSecureHash(verifyParams, ONEPAY_HASH_KEY);

        if (calculatedHash !== secureHashReceived) {
            console.error('OnePay Hash Verification Failed');
            return res.redirect(FAIL_REDIRECT);
        }

        const txnRef = params.vpc_MerchTxnRef || '';
        const responseCode = params.vpc_TxnResponseCode;
        // Extract ID from format: BP-{id}-{timestamp}
        const parts = txnRef.split('-');
        const paymentId = parts.length > 1 ? parseInt(parts[1]) : parseInt(txnRef);

        if (!paymentId || isNaN(paymentId)) {
            console.error('Invalid Payment ID in Callback:', txnRef);
            return res.redirect(FAIL_REDIRECT);
        }

        if (responseCode === '0') {
            const payment = await prisma.payment.findUnique({
                where: { id: paymentId }
            });

            if (!payment || payment.status === 'COMPLETED') {
                return res.redirect(SUCCESS_REDIRECT || '/');
            }

            const courseIds = JSON.parse(payment.payUrl);

            await prisma.$transaction(async (tx) => {
                await tx.payment.update({
                    where: { id: paymentId },
                    data: { 
                        status: 'COMPLETED',
                        transId: params.vpc_TransactionNo,
                        payUrl: null
                    }
                });

                await Promise.all(
                    courseIds.map(courseId => 
                        tx.enrollment.create({
                            data: {
                                studentId: payment.studentId,
                                courseId: courseId,
                                paymentId: paymentId
                            }
                        })
                    )
                );
            });

            return res.redirect(SUCCESS_REDIRECT || '/');
        } else {
            await prisma.payment.update({
                where: { id: paymentId },
                data: { status: 'FAILED' }
            });
            
            return res.redirect(`${FAIL_REDIRECT || '/'}?code=${responseCode}`);
        }

    } catch (error) {
        console.error('OnePay Callback Error:', error);
        res.redirect(FAIL_REDIRECT || '/');
    }
};
