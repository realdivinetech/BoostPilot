from abc import ABC, abstractmethod
from typing import Dict, Optional

class PaymentGateway(ABC):
    @abstractmethod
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
        pass

    @abstractmethod
    async def check_payment_status(self, invoice_id: str) -> str:
        pass
