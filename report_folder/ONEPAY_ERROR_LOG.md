# OnePay Sandbox Integration: Error Report

## Current Status: Redirect Error
**Error Message**: "Giao dịch của bạn đã hết hạn, hoặc không hợp lệ. Hãy vào website của đơn vị chấp nhận thẻ để thử lại."
(Your transaction has expired or is invalid. Please return to the merchant website and try again.)

---

## Technical Analysis

### 1. Security Signature (Hash)
The system is currently using **HMAC-SHA256** with a 32-character hex key. 
- **Hash Data String**: Includes all parameters starting with `vpc_` sorted alphabetically.
- **Excluded Fields**: `vpc_SecureHash` is correctly excluded.
- **Current Algorithm**: `crypto.createHmac('sha256', Buffer.from(ONEPAY_HASH_KEY, 'hex'))`

### 2. Parameter Audit
| Parameter | Value | Note |
| :--- | :--- | :--- |
| `vpc_Version` | `2` | Standard for SHA256 |
| `vpc_Command` | `pay` | Required |
| `vpc_Merchant` | `TESTONEPAY` | Sandbox Merchant ID |
| `vpc_AccessCode` | `6BEB2546` | Sandbox Access Code |
| `vpc_Amount` | `439725000` | Converted USD -> VND (High value) |
| `vpc_TicketNo` | `127.0.0.1` | Forced IPv4 format |
| `vpc_SecureHashType` | `SHA256` | Explicitly declared |

---

## Likely Causes of "Invalid Transaction"

### A. Sandbox Mode Mismatch
The `TESTONEPAY` credentials are often legacy and sometimes strictly require **MD5** hashing with `vpc_Version: 1`. 
> [!NOTE]
> If the Sandbox portal is configured for MD5 but receives a SHA256 signature, it will display the "Invalid" error even if the SHA256 logic is mathematically correct.

### B. URL Encoding Issues
OnePay is sensitive to how the query string is encoded. 
- **Current Encoding**: Manual `encodeURIComponent` which converts spaces to `%20`.
- **Potential Issue**: Some OnePay versions expect `+` for spaces or no encoding at all for the `vpc_ReturnURL` inside the hash.

### C. Return URL Restrictions
The `vpc_ReturnURL` is set to `http://localhost:5000/...`. 
- **Restriction**: Some OnePay sandboxes do not allow `localhost` or specific ports. 

---

## Proposed Next Steps
1.  **Toggle to MD5**: If SHA256 continues to fail, we must conclude the university's sandbox is configured for legacy MD5.
2.  **IP Address Check**: Ensure the public IP used by the machine matches what OnePay expects (though less critical for sandbox).
3.  **Key Format Verification**: Verify if the `ONEPAY_HASH_KEY` should be treated as a **String** instead of a **Hex Buffer** in the HMAC function.

---
*Generated: 2026-04-29*
*System: BandPath IELTS Payment Engine*
