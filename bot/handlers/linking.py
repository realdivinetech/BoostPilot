"""Website <-> Telegram account linking (one-time deep-link codes).

Flow: the user creates a code on the website (authenticated session),
then opens t.me/<bot>?start=link_<code>. The code proves control of the
website session; pressing the Confirm button in this chat proves
control of the Telegram account. Claims run the transactional
claim_link_challenge / confirm_link_challenge RPCs, which handle
attach, empty-row absorb and full merge server-side.
"""

import hashlib
import html
import logging

from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes

from database import supabase, safe_db_execute
from handlers.error_handler import handler_error_wrapper, safe_reply, answer_callback

logger = logging.getLogger(__name__)


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _mask_email(email):
    if not email or "@" not in str(email):
        return None
    name, _, domain = str(email).partition("@")
    head = name[:1] + "***" if name else "***"
    # Escaped: the masked value is interpolated into parse_mode="HTML" text.
    return html.escape(f"{head}@{domain}")


def _call_rpc(name: str, params: dict):
    try:
        res = safe_db_execute(supabase.rpc(name, params))
        return res.data if res else None
    except Exception as e:
        logger.error(f"{name} RPC failed: {e}")
        return None


def _status_message(status: str) -> str:
    return {
        "invalid": "This link code is invalid. Generate a fresh code on the website and try again.",
        "expired": "This link code has expired. Generate a fresh code on the website and try again.",
        "used": "This link code was already used. Generate a fresh code on the website if you still need to link.",
        "already_linked_elsewhere": "This Telegram account is already connected to a different BoostPilot account. Unlink it there first (Account settings on the website), then try again.",
        "both_have_email": "Both accounts already have an email sign-in. Remove the email sign-in from one of them on the website first (Account settings), then try again.",
        "error": "Something went wrong while linking. Please try again in a moment.",
    }.get(status, "Something went wrong while linking. Please try again in a moment.")


@handler_error_wrapper
async def handle_link_start(update: Update, context: ContextTypes.DEFAULT_TYPE, code: str):
    """Handles /start link_<code> - claim or ask for confirmation."""
    user = update.effective_user
    if not user:
        return
    if not code:
        await safe_reply(update, "That link looks incomplete. Generate a fresh link code on the website and open it again.")
        return

    result = _call_rpc("claim_link_challenge", {
        "p_code_hash": _sha256(code),
        "p_telegram_id": user.id,
        "p_username": user.username or None,
    })

    if not isinstance(result, dict):
        await safe_reply(update, _status_message("error"))
        return

    status = result.get("status")

    if status == "linked":
        email = _mask_email(result.get("target_email"))
        suffix = " (your previous bot account was merged in)" if result.get("empty_merge") else ""
        text = (
            "✅ <b>Telegram linked</b>{}{}\n"
            "This Telegram account is now connected to your BoostPilot account"
            "{}. Sign in on the website with your email to manage everything in one place."
        ).format(
            f" to <b>{email}</b>" if email else " to your BoostPilot account",
            suffix,
            f" ({email})" if email else "",
        )
        await safe_reply(update, text, parse_mode="HTML")
        return

    if status == "confirm_required":
        balance = float(result.get("existing_balance") or 0)
        orders = int(result.get("existing_orders") or 0)
        text = (
            "⚠️ <b>This Telegram account already has a BoostPilot account</b>\n\n"
            f"Balance: <b>${balance:.2f}</b> · Orders: <b>{orders}</b>\n\n"
            "Linking will <b>merge</b> this bot account into the website account "
            "you started from (balance, orders and history move over - nothing is lost).\n\n"
            "Press <b>Confirm link</b> to continue, or ignore this message to cancel."
        )
        keyboard = InlineKeyboardMarkup(
            [[InlineKeyboardButton("✅ Confirm link", callback_data=f"linkok:{code}")]]
        )
        if update.message:
            await update.message.reply_text(text, reply_markup=keyboard, parse_mode="HTML")
        else:
            await safe_reply(update, text, parse_mode="HTML", reply_markup=keyboard)
        return

    await safe_reply(update, _status_message(status or "error"))


@handler_error_wrapper
async def link_confirm_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Inline-button handler for linkok:<code>."""
    query = update.callback_query
    if not query or not query.data:
        return

    await answer_callback(query)
    code = query.data.split(":", 1)[1] if ":" in query.data else ""
    user = update.effective_user
    if not code or not user:
        return

    result = _call_rpc("confirm_link_challenge", {
        "p_code_hash": _sha256(code),
        "p_telegram_id": user.id,
        "p_username": user.username or None,
    })

    if not isinstance(result, dict):
        await safe_reply(update, _status_message("error"))
        return

    status = result.get("status")

    if status == "merged":
        balance = float(result.get("balance_moved") or 0)
        orders = int(result.get("orders_moved") or 0)
        email = _mask_email(result.get("target_email"))
        text = (
            "✅ <b>Accounts merged</b>{}\n\n"
            f"Moved into your website account: <b>${balance:.2f}</b> balance, "
            f"<b>{orders}</b> order(s). Everything is now in one place."
        ).format(f" with <b>{email}</b>" if email else "")
        try:
            if query.message:
                await query.edit_message_text(text, parse_mode="HTML")
                return
        except Exception:
            pass
        await safe_reply(update, text, parse_mode="HTML")
        return

    if status == "linked":
        try:
            if query.message:
                await query.edit_message_text("Telegram linked to your BoostPilot account.", parse_mode="HTML")
                return
        except Exception:
            pass
        await safe_reply(update, "Telegram linked to your BoostPilot account.")
        return

    await safe_reply(update, _status_message(status or "error"))


# ---------------------------------------------------------------------------
# Website deep-link sign-in (login_<code>) - works without the Login Widget.
# ---------------------------------------------------------------------------

_LOGIN_STATUS = {
    "invalid": "This sign-in code is invalid. Generate a fresh one on the website and try again.",
    "expired": "This sign-in code has expired. Generate a fresh one on the website and try again.",
    "used": "This sign-in code was already used. Generate a fresh one on the website if you still need to sign in.",
    "error": "Something went wrong while signing you in. Please try again in a moment.",
}


@handler_error_wrapper
async def handle_login_start(update: Update, context: ContextTypes.DEFAULT_TYPE, code: str):
    """Handles /start login_<code> - claims a website sign-in code."""
    user = update.effective_user
    if not user:
        return
    if not code:
        await safe_reply(update, "That sign-in link looks incomplete. Generate a fresh one on the website and open it again.")
        return

    result = _call_rpc("claim_login_challenge", {
        "p_code_hash": _sha256(code),
        "p_telegram_id": user.id,
        "p_username": user.username or None,
        "p_first_name": user.first_name or None,
        "p_last_name": user.last_name or None,
        "p_photo_url": getattr(user, "photo_url", None),
    })

    if not isinstance(result, dict):
        await safe_reply(update, _LOGIN_STATUS["error"])
        return

    status = result.get("status")
    if status == "claimed":
        await safe_reply(
            update,
            "Signed in - switch back to your browser tab, you are now logged in to BoostPilot.",
        )
        return

    await safe_reply(update, _LOGIN_STATUS.get(status, _LOGIN_STATUS["error"]))
