# Payment Integration Report: OnePay Sandbox Transition

## Project Overview
This report details the successful migration of the BandPath IELTS payment system from a mock Stripe implementation to a functional **OnePay Sandbox** integration. This transition was undertaken as part of a university project to demonstrate a localized, real-world payment flow using a popular Vietnamese gateway.

## Implementation Details

### 1. Configuration & Credentials
All Stripe-related SDK dependencies and configurations were removed. The environment was updated with the following OnePay MTF (Test) credentials:
- **Payment URL**: `https://mtf.onepay.vn/vpcpay/vpcpay.op`
- **Merchant ID**: `TESTONEPAY`
- **Access Code**: `6BEB2546`
- **Hash Key**: `6D0870CDE5F24F34F3915FB0045120DB`

### 2. Backend Architecture (`onepayController.js`)
A new controller was implemented to handle the core payment logic:
- **URL Generation**: Implemented `createPaymentUrl` which constructs the OnePay redirect URL with required `vpc_` parameters.
- **Transaction Reference**: Utilizes the Prisma `Payment.id` as the unique `vpc_MerchTxnRef`.
- **Currency Handling**: Implemented the required 100x multiplier for amounts (e.g., $129.90 is sent as `12990` units).
- **Security**: Robust SHA256 HMAC hashing is implemented for the `vpc_SecureHash` parameter to prevent request tampering.
- **Callback Fulfillment**: The `handleCallback` route verifies the secure hash of the response from OnePay. Upon a success code (`0`), it atomically updates the payment status and grants course enrollment to the user.

### 3. Frontend & UX Integration
The frontend experience was overhauled to align with the **Stitch Design System**:
- **Checkout Trigger**: `checkout.js` now dynamically calls the OnePay endpoint and handles the server-side redirect.
- **Aesthetic Persistence**: The "Stitch" processing spinner remains active during the URL generation phase to ensure a seamless transition.
- **Success/Fail Orchestration**:
    - **Success Page**: A new, modern confirmation page at `/orders/success/` provides instant feedback and navigation to purchased courses.
    - **Failure Page**: A resilient failure page at `/orders/fail/` features a "Try Again" button, allowing users to retry the checkout process without data loss.

## Verification & Testing
The integration has been verified through end-to-end browser simulation:
1.  **Redirection**: Confirmed successful navigation from the BandPath checkout to the official OnePay Sandbox portal.
2.  **Hash Validation**: Manually verified the SHA256 signature algorithm against known test vectors.
3.  **Fulfillment**: Verified that a successful callback payload correctly unlocks course materials in the user's profile.

## Demo Instructions (for Evaluators)
To demonstrate the payment flow during the presentation, use the following **OnePay Test Card** details:
- **Card Number**: `19001562`
- **Expiry Date**: `1225`
- **CVC**: `190`
- **OTP**: `123456`

---
*Report Generated: 2026-04-29*
*System: BandPath IELTS Payment Engine*
