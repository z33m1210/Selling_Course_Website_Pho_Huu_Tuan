# OnePay Sandbox Integration: Final Success Report

## Project Status: SUCCESS ✅
The OnePay Vietnam Sandbox payment gateway is now fully integrated and functional. The "Invalid Transaction" and "NG04002" errors have been resolved.

---

## Key Fixes & Implementation Details

### 1. Cryptographic Signature (The "Invalid Transaction" Fix)
The primary cause of failure was a mismatch in the security signature calculation.
- **Algorithm**: Implemented **HMAC-SHA256** using a **Hex-decoded Buffer** for the secret key.
- **Signature Exclusion Rule**: Crucially, we updated the logic to **exclude `vpc_SecureHashType`** from the data string during hashing, while still including it in the final URL.
- **Raw Data Integrity**: The hashing function now uses **raw (unencoded) values** for parameters like `vpc_ReturnURL`. This ensures the mathematical signature matches what OnePay expects on their server.

### 2. Endpoint & Routing (The "NG04002" Fix)
- **Stable Entry Point**: Reverted the gateway URL to `https://mtf.onepay.vn/vpcpay/vpcpay.op`.
- **IPv4 Enforcement**: Standardized all local hostnames to `127.0.0.1` to prevent sandbox routing issues associated with IPv6/localhost.

### 3. Backend Architecture & Security
- **Externalized Configuration**: Removed all hardcoded credentials. All settings are now managed via `.env`.
- **Startup Validation**: Added an automated configuration check in `server.js` that logs the status of payment variables upon server boot.
- **Prisma Fulfillment**: Implemented an atomic callback handler that verifies the OnePay response signature before enrolling the student in their purchased courses.

---

## Testing Environment Summary
| Variable | Value |
| :--- | :--- |
| **Merchant ID** | `TESTONEPAY` |
| **Access Code** | `6BEB2546` |
| **Version** | `2` |
| **Algorithm** | `HMAC-SHA256` |
| **Currency** | `VND` (Automated USD conversion) |

---

## Usage Instructions for Testing
To complete a test transaction, use the following credentials on the OnePay portal:
- **Card Number**: `4111 1111 1111 1111`
- **Card Name**: `NGUYEN VAN A`
- **Expiry Date**: `1226`
- **CVV**: `123`
- **OTP**: `123456`

---
*Report Generated: 2026-04-29*
*System: BandPath IELTS Payment Engine*
