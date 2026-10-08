"""
Korapay payment gateway integration.
"""

import httpx
import logging
import json
import os
from typing import Dict, Optional
from .base_gateway import PaymentGateway

logger = logging.getLogger(__name__)


class KorapayGateway(PaymentGateway):
    """Korapay payment gateway implementation."""

    def __init__(self, secret_key: str, public_key: str):
        """
        Initialize Korapay gateway.

        Args:
            secret_key: Korapay Secret Key
            public_key: Korapay Public Key
        """
        self.secret_key = secret_key
        self.public_key = public_key
        self.base_url = "https://api.korapay.com/merchant/api/v1"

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
        """
        Create a Korapay checkout session.
        """
        try:
            # Korapay supports multiple currencies
            supported_currencies = ["NGN", "USD", "GBP", "GHS", "KES", "ZAR", "XAF", "XOF", "EGP"]
            if currency not in supported_currencies:
                return {"status": "error", "message": f"Currency {currency} is not supported by Korapay"}

            # Korapay expects amount as a number. Round to 2 minor-unit decimals
            # (half-up) at the boundary so the invoice amount never carries float
            # drift that would mismatch the stored reference the webhook compares.
            def _quantize_money(value):
                from decimal import Decimal, ROUND_HALF_UP
                try:
                    return float(Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))
                except Exception:
                    return float(value)

            data = {
                "amount": _quantize_money(amount),
                "currency": currency,
                "reference": order_id,
                "notification_url": url_callback,
                "redirect_url": url_success or url_return,
                "customer": {
                    "email": f"user_{user_id}@boostpilot.com",  # Placeholder email if none provided
                    "name": f"User {user_id}"
                },
                "description": description,
                "merchant_bears_cost": False
            }

            headers = {
                "Authorization": f"Bearer {self.secret_key}",
                "Content-Type": "application/json"
            }

            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(f"{self.base_url}/charges/initialize", json=data, headers=headers)
                resp.raise_for_status()
                result = resp.json()
                
                if result.get("status") and result.get("data"):
                    # Map to a consistent format for the bot/miniapp
                    return {
                        "status": "success",
                        "invoice_id": result["data"].get("reference"),
                        "url": result["data"].get("checkout_url"),
                        "reference": result["data"].get("reference")
                    }
                else:
                    return {"status": "error", "message": result.get("message", "Unknown error")}

        except httpx.HTTPStatusError as e:
            logger.error(f"Korapay API HTTP error: {e.response.text}")
            return {"status": "error", "message": f"HTTP {e.response.status_code}: {e.response.text}"}
        except Exception as e:
            logger.error(f"Korapay invoice creation error: {e}")
            return {"status": "error", "message": str(e)}

    async def check_payment_status(self, invoice_id: str) -> str:
        """
        Check the status of a Korapay transaction.
        """
        try:
            headers = {
                "Authorization": f"Bearer {self.secret_key}",
                "Content-Type": "application/json"
            }

            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(f"{self.base_url}/charges/{invoice_id}", headers=headers)
                resp.raise_for_status()
                result = resp.json()

                if not result.get("status"):
                    return "error"

                data = result.get("data", {})
                status = data.get("status", "").lower()

                if status == "success":
                    return "completed"
                elif status in {"pending", "processing"}:
                    return "pending"
                elif status in {"failed", "cancelled"}:
                    return "failed"
                else:
                    return "pending"

        except Exception as e:
            logger.error(f"Korapay status check error: {e}")
            return "error"
