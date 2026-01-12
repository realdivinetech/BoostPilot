"""
Heleket payment gateway integration.
"""

import httpx
import logging
import json
import os
from json import JSONDecodeError
from typing import Dict, Optional
from .base_gateway import PaymentGateway

logger = logging.getLogger(__name__)


class HeleketGateway(PaymentGateway):
    """Heleket payment gateway implementation."""

    def __init__(self, api_key: str, shop_id: str):
        """
        Initialize Heleket gateway.

        Args:
            api_key: Heleket API key
            shop_id: Shop ID
        """
        self.api_key = api_key
        self.shop_id = shop_id
        self.base_url = "https://api.heleket.com/v1"

    async def create_invoice(
        self,
        amount: float,
        currency: str,
        order_id: str,
        description: str,
        user_id: int,
        url_callback: Optional[str] = None,
        url_success: Optional[str] = None,
        url_return: Optional[str] = None,
    ) -> Dict:
        try:
            amt_str = f"{float(amount):.2f}"
            data = {
                "amount": amt_str,
                "currency": currency,
                "order_id": order_id,
                "is_payment_multiple": True,
                "lifetime": 3600,
            }
            if description:
                data["additional_data"] = description
            if url_callback:
                data["url_callback"] = url_callback
            if url_success:
                data["url_success"] = url_success
            if url_return:
                data["url_return"] = url_return

            # Build JSON exactly as sent in the request body to avoid signature mismatches
            payload = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
            import base64 as _b64
            b64_bytes = _b64.b64encode(payload.encode("utf-8"))
            b64_text = b64_bytes.decode("ascii")
            import hashlib as _hashlib
            mode = (os.getenv("HELEKET_SIGN_MODE") or "").strip().lower()

            def compute(mode_name: str) -> str:
                k = self.api_key.encode("utf-8")
                m = self.shop_id.encode("utf-8")
                if mode_name == "b64_plus_key":
                    return _hashlib.md5((b64_text + self.api_key).encode("utf-8")).hexdigest()
                if mode_name == "key_plus_b64":
                    return _hashlib.md5((self.api_key + b64_text).encode("utf-8")).hexdigest()
                if mode_name == "b64_plus_key_plus_merchant":
                    return _hashlib.md5((b64_text + self.api_key + self.shop_id).encode("utf-8")).hexdigest()
                if mode_name == "raw_plus_key":
                    return _hashlib.md5(payload.encode("utf-8") + k).hexdigest()
                if mode_name == "key_plus_raw":
                    return _hashlib.md5(k + payload.encode("utf-8")).hexdigest()
                if mode_name == "raw_plus_key_plus_merchant":
                    return _hashlib.md5(payload.encode("utf-8") + k + m).hexdigest()
                if mode_name == "upper_b64_plus_key":
                    return _hashlib.md5((b64_text + self.api_key).encode("utf-8")).hexdigest().upper()
                if mode_name == "upper_key_plus_b64":
                    return _hashlib.md5((self.api_key + b64_text).encode("utf-8")).hexdigest().upper()
                return ""

            headers = {"merchant": self.shop_id, "Content-Type": "application/json"}

            async with httpx.AsyncClient(timeout=15.0) as client:
                # Choose signature: default to canonical b64_plus_key if not set
                sign = compute(mode or "b64_plus_key") or compute("b64_plus_key")
                headers["sign"] = sign
                
                try:
                    # Send EXACT payload string to match signature
                    resp = await client.post(f"{self.base_url}/invoice/create", content=payload, headers=headers)
                    resp.raise_for_status()
                    return resp.json()
                except httpx.HTTPStatusError as e:
                    logger.error(f"Heleket API HTTP error: {e.response.text}")
                    return {"status": "error", "message": f"HTTP {e.response.status_code}"}
                except Exception as e:
                    logger.error(f"Heleket API connection error: {e}")
                    return {"status": "error", "message": str(e)}

        except Exception as e:
            logger.error(f"Heleket invoice creation error: {e}")
            return {"status": "error", "message": str(e)}

    async def check_payment_status(self, invoice_id: str) -> str:
        try:
            data = {"merchant_payment_uuid": invoice_id}
            # Build JSON exactly as sent in the request body to avoid signature mismatches
            payload = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
            import base64 as _b64
            b64_bytes = _b64.b64encode(payload.encode("utf-8"))
            b64_text = b64_bytes.decode("ascii")
            b64_no_pad = b64_bytes.rstrip(b"=")
            b64_url = _b64.urlsafe_b64encode(payload.encode("utf-8"))
            import hashlib as _hashlib
            mode = (os.getenv("HELEKET_SIGN_MODE") or "").strip().lower()

            def compute(mode_name: str) -> str:
                k = self.api_key.encode("utf-8")
                m = self.shop_id.encode("utf-8")
                if mode_name == "b64_plus_key":
                    return _hashlib.md5((b64_text + self.api_key).encode("utf-8")).hexdigest()
                if mode_name == "key_plus_b64":
                    return _hashlib.md5((self.api_key + b64_text).encode("utf-8")).hexdigest()
                if mode_name == "b64_plus_key_plus_merchant":
                    return _hashlib.md5((b64_text + self.api_key + self.shop_id).encode("utf-8")).hexdigest()
                if mode_name == "raw_plus_key":
                    return _hashlib.md5(payload.encode("utf-8") + k).hexdigest()
                if mode_name == "key_plus_raw":
                    return _hashlib.md5(k + payload.encode("utf-8")).hexdigest()
                if mode_name == "raw_plus_key_plus_merchant":
                    return _hashlib.md5(payload.encode("utf-8") + k + m).hexdigest()
                if mode_name == "upper_b64_plus_key":
                    return _hashlib.md5((b64_text + self.api_key).encode("utf-8")).hexdigest().upper()
                if mode_name == "upper_key_plus_b64":
                    return _hashlib.md5((self.api_key + b64_text).encode("utf-8")).hexdigest().upper()
                return ""

            headers = {"merchant": self.shop_id, "Content-Type": "application/json"}

            async with httpx.AsyncClient(timeout=10.0) as client:
                # Choose signature: default to canonical b64_plus_key if not set
                sign = compute(mode or "b64_plus_key") or compute("b64_plus_key")
                headers["sign"] = sign
                
                try:
                    for ep in ("/payment/info", "/payment/information"):
                        resp = await client.post(f"{self.base_url}{ep}", content=payload, headers=headers)
                        if resp.status_code != 200:
                            continue
                        try:
                            result = resp.json()
                        except JSONDecodeError:
                            return "error"
                        status = (result.get("result") or {}).get("status") or result.get("status", "unknown")
                        is_final = (result.get("result") or {}).get("is_final") or result.get("is_final", False)
                        if status in {"paid", "paid_over", "refund_paid"}:
                            return "completed"
                        if status in {"confirm_check", "check", "process", "wrong_amount_waiting"}:
                            return "pending"
                        if status == "wrong_amount":
                            return "pending"
                        if status in {"fail", "system_fail", "refund_fail", "locked"}:
                            return "failed"
                        if status == "refund_process":
                            return "pending"
                        if status == "cancel" or is_final:
                            return "failed"
                        return "pending"
                except Exception as e:
                    logger.warning(f"Heleket status check failed: {e}")
                    return "error"
            return "error"
        except Exception as e:
            logger.error(f"Heleket status check error: {e}")
            return "error"
