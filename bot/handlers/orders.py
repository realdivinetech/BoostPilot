import logging
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CommandHandler, CallbackQueryHandler, MessageHandler, filters
from database import supabase, get_price, safe_float, safe_db_execute
from config import BOT_INTERNAL_KEY
from handlers.error_handler import handler_error_wrapper, safe_reply, get_user_id, answer_callback, is_admin_user, md
from handlers.registry import cancel_active
import json

logger = logging.getLogger(__name__)

# Stages
SELECT_SERVICE, ENTER_LINK, ENTER_QUANTITY, ENTER_PROMO, CONFIRM_ORDER, SEARCH_QUERY = range(6)

def get_effective_markup(service):
    """
    Hierarchical markup logic: service > category > platform > provider
    """
    if not service:
        return 0.0
        
    # 1. Service Level
    if service.get('markup_pct') and safe_float(service['markup_pct']) > 0:
        return safe_float(service['markup_pct'])
    
    # 2. Category Level
    cat = service.get('categories')
    if cat and cat.get('markup_pct') and safe_float(cat['markup_pct']) > 0:
        return safe_float(cat['markup_pct'])
        
    # 3. Platform Level
    plat = service.get('platforms')
    if plat and plat.get('markup_pct') and safe_float(plat['markup_pct']) > 0:
        return safe_float(plat['markup_pct'])
        
    # 4. Provider Level
    prov = service.get('providers')
    if prov and prov.get('markup_pct') and safe_float(prov['markup_pct']) > 0:
        return safe_float(prov['markup_pct'])
        
    return 0.0

def format_price(amount: float, currency: str) -> str:
    """
    Formats price with precision based on the user request (up to 6 decimal places).
    """
    if amount == 0:
        return f"{currency} 0.00"
    
    # If it's a very small amount, show more precision
    if abs(amount) < 0.01:
        return f"{currency} {amount:.6f}"
    elif abs(amount) < 1.0:
        return f"{currency} {amount:.4f}"
    else:
        # Standard display: 2 decimal places with thousands separator
        return f"{currency} {amount:,.2f}"


def truncate_text(value: str, max_length: int = 22) -> str:
    """Shorten text for button labels while preserving readability."""
    if not isinstance(value, str):
        return str(value or '')
    cleaned = value.strip()
    if len(cleaned) <= max_length:
        return cleaned
    return cleaned[: max_length - 1].rstrip() + '…'

@handler_error_wrapper
async def services_list(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /services command. Lists platforms from the database.
    """
    user = update.effective_user
    if not user:
        logger.warning("services_list called without effective_user")
        return

    cancel_active(update)
    await answer_callback(update.callback_query)

    res = safe_db_execute(supabase.table("platforms").select("id, name").eq("is_active", True).order("sort_order", desc=False))
    platforms = res.data if res and res.data else []
    
    # Get count of services for each platform
    svc_counts = safe_db_execute(supabase.table("services").select("platform_id").eq("is_active", True))
    counts = {}
    svc_data = svc_counts.data if svc_counts and svc_counts.data else []
    for svc in svc_data:
        if not isinstance(svc, dict):
            continue
        pid = svc.get('platform_id')
        if pid:
            counts[pid] = counts.get(pid, 0) + 1

    keyboard = []
    row = []
    for plat in platforms:
        if not isinstance(plat, dict):
            continue
        count = counts.get(plat.get('id'), 0)
        label = f"📂 {truncate_text(plat.get('name', 'Unknown'), 18)} ({count})"
        row.append(InlineKeyboardButton(label, callback_data=f"plat_{plat.get('id')}"))
        if len(row) == 2:
            keyboard.append(row)
            row = []
    if row:
        keyboard.append(row)
    keyboard.append([InlineKeyboardButton("🔎 Search Services", callback_data="svc_search")])
    keyboard.append([InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")])
    reply_markup = InlineKeyboardMarkup(keyboard)
    text = "🛍 **Select a Platform:**"
    
    if update.callback_query:
        await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def show_subcategories(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return
    await query.answer()
    cancel_active(update)

    data = query.data
    if not data or "_" not in data:
        return
        
    try:
        platform_id = int(data.split("_", 1)[1])
    except (ValueError, IndexError):
        return
    
    # Get platform name
    plat_res = safe_db_execute(supabase.table("platforms").select("name").eq("id", platform_id).maybe_single())
    platform_name = 'Unknown'
    if plat_res and plat_res.data and isinstance(plat_res.data, dict):
        platform_name = plat_res.data.get('name', 'Unknown')
    
    # Get categories for this platform
    res = safe_db_execute(supabase.table("categories").select("id, name").eq("platform_id", platform_id).eq("is_active", True).order("sort_order", desc=False))
    categories = res.data if res and res.data else []
    
    # Get count of services for each category
    svc_counts = safe_db_execute(supabase.table("services").select("category_id").eq("platform_id", platform_id).eq("is_active", True))
    counts = {}
    svc_data = svc_counts.data if svc_counts and svc_counts.data else []
    for svc in svc_data:
        if not isinstance(svc, dict):
            continue
        cid = svc.get('category_id')
        if cid:
            counts[cid] = counts.get(cid, 0) + 1

    keyboard = []
    row = []
    for cat in categories:
        if not isinstance(cat, dict):
            continue
        cid = cat.get('id')
        if cid is None:
            continue
        count = counts.get(cid, 0)
        label = f"{truncate_text(cat.get('name', 'Unknown'), 18)} ({count})"
        row.append(InlineKeyboardButton(label, callback_data=f"sub_{platform_id}::{cid}"))
        if len(row) == 2:
            keyboard.append(row)
            row = []
    if row:
        keyboard.append(row)
    keyboard.append([InlineKeyboardButton("🔙 Back to Platforms", callback_data="menu_services")])
    reply_markup = InlineKeyboardMarkup(keyboard)
    await query.edit_message_text(f"📂 **{md(platform_name)}**\nSelect a category:", reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def show_services_in_category(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return
    cancel_active(update)

    data = query.data
    if not data:
        return
        
    user = update.effective_user
    if not user:
        return

    if data.startswith("sub_"):
        try:
            _, rest = data.split("_", 1)
            _platform_id_str, category_id_str = rest.split("::", 1)
            category_id = int(category_id_str)
        except (ValueError, IndexError):
            return
    elif data.startswith("cat_"):
        # Legacy button still live in old messages: cat_{id} or cat_{name}.
        # Resolve either form to a modern category_id; never fall back to the
        # deprecated services.category text column.
        raw = data[4:]
        category_id = None
        if raw:
            try:
                category_id = int(raw)
            except ValueError:
                name_res = safe_db_execute(supabase.table("categories").select("id").eq("name", raw).maybe_single())
                if name_res and name_res.data and isinstance(name_res.data, dict):
                    category_id = name_res.data.get('id')
        if category_id is None:
            # First (and only) answer carries the toast.
            await answer_callback(query, "⌛ This category is no longer available. Tap /start to refresh the list.")
            return
    else:
        return

    await query.answer()

    # Get category name
    cat_res = safe_db_execute(supabase.table("categories").select("name").eq("id", category_id).maybe_single())
    category_label = cat_res.data.get('name', 'Unknown') if (cat_res and cat_res.data and isinstance(cat_res.data, dict)) else 'Unknown'

    services_res = safe_db_execute(supabase.table("services").select("*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)").eq("category_id", category_id).eq("is_active", True))
    services = services_res.data if services_res and services_res.data else []
    
    # Get user currency for price display
    user_res = safe_db_execute(supabase.table("users").select("currency").eq("telegram_id", user.id).maybe_single())
    user_currency = 'USD'
    if user_res and user_res.data and isinstance(user_res.data, dict):
        user_currency = user_res.data.get('currency', 'USD')
    
    keyboard = []
    for service in (services or []):
        if not isinstance(service, dict):
            continue
        base_price = safe_float(service.get('rate_per_1000_base'))
        markup = get_effective_markup(service)
        price_usd = base_price * (1 + (markup / 100))
        
        # Convert to user currency
        price_val, price_curr = get_price(price_usd, user_currency)
        
        svc_name = service.get('name', 'Unknown')
        svc_id = service.get('id')
        price_str = format_price(price_val, price_curr)
        label = f"[{price_str}] {truncate_text(svc_name, 24)}"
        keyboard.append([InlineKeyboardButton(label, callback_data=f"svc_{svc_id}")])
        
    keyboard.append([InlineKeyboardButton("🔙 Back to Categories", callback_data="menu_services")])
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await query.edit_message_text(f"📂 **{md(category_label)}**\nSelect a service:", reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def search_prompt(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return
    await query.answer()
    cancel_active(update)
    await query.edit_message_text("🔎 Send a keyword to search services (e.g., followers, instagram):", reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("❌ Cancel", callback_data="menu_services")]]))
    return SEARCH_QUERY

@handler_error_wrapper
async def search_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return SEARCH_QUERY
        
    user = update.effective_user
    if not user:
        return SEARCH_QUERY

    q = update.message.text.strip()
    if len(q) < 2:
        await update.message.reply_text("Please enter at least 2 characters.")
        return SEARCH_QUERY
    res = safe_db_execute(supabase.table("services").select("*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)").ilike("name", f"%{q}%").eq("is_active", True).limit(10))
    data = res.data if res and res.data else []
    
    # Get user currency for price display
    user_res = safe_db_execute(supabase.table("users").select("currency").eq("telegram_id", user.id).maybe_single())
    user_currency = 'USD'
    if user_res and user_res.data and isinstance(user_res.data, dict):
        user_currency = user_res.data.get('currency', 'USD')
    
    # Also search categories and platforms if name yields too few
    if len(data) < 5:
        # Search categories
        cat_ids_res = safe_db_execute(supabase.table("categories").select("id").ilike("name", f"%{q}%"))
        cat_data = cat_ids_res.data if cat_ids_res and cat_ids_res.data else []
        cat_ids = [c['id'] for c in cat_data if isinstance(c, dict) and 'id' in c]
        
        # Search platforms
        plat_ids_res = safe_db_execute(supabase.table("platforms").select("id").ilike("name", f"%{q}%"))
        plat_data = plat_ids_res.data if plat_ids_res and plat_ids_res.data else []
        plat_ids = [p['id'] for p in plat_data if isinstance(p, dict) and 'id' in p]
        
        if cat_ids or plat_ids:
            svc_query = supabase.table("services").select("*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)").eq("is_active", True)
            
            filter_clauses = []
            if cat_ids:
                filter_clauses.append(f"category_id.in.({','.join(map(str, cat_ids))})")
            if plat_ids:
                filter_clauses.append(f"platform_id.in.({','.join(map(str, plat_ids))})")
            
            if filter_clauses:
                extra_res = safe_db_execute(svc_query.or_(",".join(filter_clauses)).limit(10))
                ids = {d['id'] for d in (data or []) if isinstance(d, dict) and 'id' in d}
                extra_data = extra_res.data if extra_res and extra_res.data else []
                for s in extra_data:
                    if isinstance(s, dict) and s.get('id') not in ids:
                        data.append(s)
    if not data:
        await update.message.reply_text("No services found. Try another keyword.")
        return SEARCH_QUERY
    keyboard = []
    for svc in (data or []):
        if not isinstance(svc, dict):
            continue
        base_price = safe_float(svc.get('rate_per_1000_base'))
        markup = get_effective_markup(svc)
        price_usd = base_price * (1 + (markup / 100))
        
        # Convert to user currency
        price_val, price_curr = get_price(price_usd, user_currency)
        
        plat_data = svc.get('platforms')
        plat_name = plat_data.get('name', 'Other') if isinstance(plat_data, dict) else 'Other'
        cat_data = svc.get('categories')
        cat_name = cat_data.get('name', 'General') if isinstance(cat_data, dict) else 'General'
        
        price_str = format_price(price_val, price_curr)
        label = f"[{price_str}] {svc.get('name', 'Unknown')}"
        keyboard.append([InlineKeyboardButton(label, callback_data=f"svc_{svc.get('id')}")])
    keyboard.append([InlineKeyboardButton("🔙 Back", callback_data="menu_services")])
    reply_markup = InlineKeyboardMarkup(keyboard)
    await update.message.reply_text("🔎 Results:", reply_markup=reply_markup)
    return ConversationHandler.END

# --- Order Tracking ---

@handler_error_wrapper
async def my_orders_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /orders command. Shows recent orders.
    """
    user = update.effective_user
    if not user:
        return

    cancel_active(update)
    query = update.callback_query
    if query:
        await query.answer()

    # Get User DB ID
    user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user.id).maybe_single())
    user_data = user_res.data if user_res else None
    if not user_data or not isinstance(user_data, dict):
        msg = "Please /start first."
        if query: await query.edit_message_text(msg)
        elif update.message: await update.message.reply_text(msg)
        return
        
    user_db_id = user_data.get('id')
    if not user_db_id:
        return
    
    # Fetch last 5 orders
    orders_res = safe_db_execute(supabase.table("orders") \
        .select("id, service_id, link, quantity, status, charge, charge_usd, currency, created_at, services(name)") \
        .eq("user_id", user_db_id) \
        .order("created_at", desc=True) \
        .limit(5))
        
    header = (
        "📦 **Your Orders**\n"
        "━━━━━━━━━━━━━━━━━━━━━━\n"
    )
    
    orders_data = orders_res.data if orders_res and orders_res.data else []
    TERMINAL_STATUSES = {'completed', 'partial', 'refunded', 'failed', 'cancelled', 'canceled', 'error'}
    reorder_rows = []
    if not orders_data:
        text = header + "_You haven't placed any orders yet. Start growing today!_"
        keyboard = [[InlineKeyboardButton("🛍 Browse Services", callback_data="menu_services")]]
        keyboard.append([InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")])
        reply_markup = InlineKeyboardMarkup(keyboard)
        if query: 
            await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        elif update.message: 
            await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        # Get user currency for display conversion
        user_res_curr = safe_db_execute(supabase.table("users").select("currency").eq("id", user_db_id).maybe_single())
        user_currency = (user_res_curr.data or {}).get('currency', 'USD') if user_res_curr and user_res_curr.data else 'USD'
        
        order_list_text = header
        for order in orders_data:
            status = order['status']
            status_emoji = {
                'pending': "⏳",
                'processing': "⚙️",
                'completed': "✅",
                'partial': "⚠️",
                'refunded': "💰",
                'failed': "❌",
                'cancelled': "🚫",
                'error': "🔴",
                'canceled': "🚫"
            }.get(status, "🔵")
            
            service_name = order.get('services', {}).get('name', 'Unknown Service')
            display_name = service_name
            
            # Convert charge to user currency for consistency
            order_charge = safe_float(order.get('charge'))
            order_currency = order.get('currency', 'USD')
            order_charge_usd = safe_float(order.get('charge_usd'))
            
            if order_currency == user_currency:
                charge_val = order_charge
                display_curr = order_currency
            elif order_charge_usd > 0:
                charge_val, display_curr = get_price(order_charge_usd, user_currency, include_spread=True)
            else:
                # Fallback: convert from order currency to USD then to user currency
                from database import convert_to_usd
                usd_val = convert_to_usd(order_charge, order_currency, include_spread=False)
                charge_val, display_curr = get_price(usd_val, user_currency, include_spread=True)
            
            charge_str = format_price(charge_val, display_curr)
            order_list_text += (
                f"{status_emoji} **{md(display_name)}**\n"
                f"└ ID: `{str(order['id'])[:8]}` • {charge_str}\n\n"
            )

            if str(status or '').lower() in TERMINAL_STATUSES:
                reorder_rows.append(
                    [InlineKeyboardButton(f"🔁 Reorder {str(order['id'])[:8]}", callback_data=f"reorder_{order['id']}")]
                )

        keyboard = reorder_rows + [
            [InlineKeyboardButton("🔄 Refresh Status", callback_data="menu_orders")],
            [InlineKeyboardButton("🛍 New Order", callback_data="menu_services")],
            [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)

        if query:
            await query.edit_message_text(order_list_text, reply_markup=reply_markup, parse_mode='Markdown')
        elif update.message:
            await update.message.reply_text(order_list_text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def toggle_favorite(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query or not query.data:
        return

    try:
        service_id = int(query.data.split("_")[1])
        user = update.effective_user
        if not user:
            await answer_callback(query, "Please /start first.")
            return

        user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user.id).maybe_single())
        user_id = user_res.data.get('id') if user_res and user_res.data and isinstance(user_res.data, dict) else None
        if not user_id:
            if query.message:
                await query.edit_message_text("Please /start first.")
            await answer_callback(query, "Please /start first.")
            return

        exists = safe_db_execute(supabase.table("favorites").select("id").eq("user_id", user_id).eq("service_id", service_id).maybe_single())
        if exists and exists.data:
            safe_db_execute(supabase.table("favorites").delete().eq("user_id", user_id).eq("service_id", service_id))
            await answer_callback(query, "Removed from favorites")
        else:
            safe_db_execute(supabase.table("favorites").insert({"user_id": user_id, "service_id": service_id}))
            await answer_callback(query, "Added to favorites")
    except Exception:
        await answer_callback(query, "Could not update favorites")

@handler_error_wrapper
async def reorder_order(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return ConversationHandler.END
    await query.answer()
    cancel_active(update)

    if not query.data:
        return ConversationHandler.END

    order_id = query.data.split("_")[1]
    # Fetch order
    res = safe_db_execute(supabase.table("orders").select("*").eq("id", order_id).maybe_single())
    order = res.data if res and res.data else None
    if not order:
        if query.message:
            await query.edit_message_text("Order not found.")
        return ConversationHandler.END

    user = update.effective_user
    if not user:
        return ConversationHandler.END

    # Ownership: only the buyer (or the admin) may reorder an order.
    if not is_admin_user(user):
        owner_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user.id).maybe_single())
        owner_id = owner_res.data.get('id') if owner_res and owner_res.data and isinstance(owner_res.data, dict) else None
        if not owner_id or str(order.get('user_id')) != str(owner_id):
            if query.message:
                await query.edit_message_text("❌ Order not found.")
            return ConversationHandler.END

    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END

    # Prefill context
    user_data['service_id'] = order['service_id']
    user_data['link'] = order['link']
    user_data['quantity'] = order['quantity']
    # Never carry a promo code from a previous flow into this order.
    user_data.pop('promo_code', None)
    
    # Fetch service with hierarchy
    sres = safe_db_execute(supabase.table("services").select("*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)").eq("id", order['service_id']).maybe_single())
    service = sres.data if sres and sres.data else None
    if not service:
        if query.message:
            await query.edit_message_text("Service not found.")
        return ConversationHandler.END
        
    user_data['service'] = service
    # Compute pricing summary
    user_tg = user.id
    user_res = safe_db_execute(supabase.table("users").select("currency").eq("telegram_id", user_tg).maybe_single())
    user_currency = (user_res.data or {}).get('currency', 'USD') if user_res and user_res.data else 'USD'
    user_data['currency'] = user_currency
    
    base_rate = float(service.get('rate_per_1000_base', 0))
    markup_pct = get_effective_markup(service)
    effective_rate_usd = base_rate * (1.0 + (markup_pct / 100.0))
    qty = int(order['quantity'])
    
    cost_usd = (effective_rate_usd / 1000.0) * qty
    cost_val, cost_curr = get_price(cost_usd, user_currency)
    
    cost_str = format_price(cost_val, cost_curr)
    text = (
        f"📝 **Reorder Summary**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🛒 **Service:** {md(service['name'])}\n"
        f"🔗 **Link:** `{order['link']}`\n"
        f"🔢 **Quantity:** {qty:,}\n"
        f"💰 **Est. Cost:** {cost_str}\n\n"
        f"❓ **Confirm this order?**"
    )
    keyboard = [
        [InlineKeyboardButton("✅ Confirm Order", callback_data="confirm_order")],
        [InlineKeyboardButton("❌ Cancel", callback_data="cancel_order")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    if query.message:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return CONFIRM_ORDER

# --- Order Wizard ---

@handler_error_wrapper
async def start_order(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Triggered when a service is selected (svc_ID).
    """
    query = update.callback_query
    if not query:
        return ConversationHandler.END
    await query.answer()
    cancel_active(update)

    if not query.data or not query.data.startswith("svc_"):
        return ConversationHandler.END

    service_id = query.data.split("_")[1]
    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END

    user_data['service_id'] = service_id
    # A promo applied to an earlier order must not leak into this one.
    user_data.pop('promo_code', None)
    
    # Fetch service details with hierarchy
    res = safe_db_execute(supabase.table("services").select("*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)").eq("id", service_id).maybe_single())
    service = res.data if res and res.data else None
    if not service:
        if query.message:
            await query.edit_message_text("❌ Service not found.")
        return ConversationHandler.END
    
    user_data['service'] = service
    # Fetch user currency and fx rate
    user = update.effective_user
    if not user:
        return ConversationHandler.END
    
    user_tg = user.id
    user_res = safe_db_execute(supabase.table("users").select("currency").eq("telegram_id", user_tg).maybe_single())
    user_currency = (user_res.data or {}).get('currency', 'USD') if user_res and user_res.data else 'USD'
    user_data['currency'] = user_currency
    
    # Compute display rate per 1000 considering markup
    base_rate = float(service.get('rate_per_1000_base', 0))
    markup_pct = get_effective_markup(service)
    effective_rate_usd = base_rate * (1.0 + (markup_pct / 100.0))
    
    # Convert to user currency
    price_val, price_curr = get_price(effective_rate_usd, user_currency)
    
    # Get custom field labels/descriptions
    field_labels = service.get('field_labels') or {}
    field_descriptions = service.get('field_descriptions') or {}
    link_label = field_labels.get('link', 'Link')
    link_desc = field_descriptions.get('link', '')

    price_str = format_price(price_val, price_curr)
    desc_line = f"ℹ️ {md(link_desc)}\n" if link_desc else ""
    text = (
        f"✅ **Selected Service:**\n{md(service['name'])}\n\n"
        f"💰 **Price:** {price_str} per 1000\n"
        f"📉 **Min:** {service['min_qty']} | 📈 **Max:** {service['max_qty']}\n\n"
        f"{('🛈 ' + md(service['eta_hint'])) if service.get('eta_hint') else ''}\n"
        f"{('📝 ' + md(service['description'])) if service.get('description') else ''}\n"
        f"{desc_line}"
        f"🔗 **Please enter the {md(link_label)} for this order:**"
    )
    
    keyboard = [
        [InlineKeyboardButton("⭐ Add to Favorites", callback_data=f"fav_{service_id}")],
        [InlineKeyboardButton("🔙 Cancel", callback_data="cancel_order")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query.message:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return ENTER_LINK

@handler_error_wrapper
async def order_link_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return ENTER_LINK
    link = update.message.text.strip()
    
    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END
        
    service = user_data.get('service')
    if not service:
        return ConversationHandler.END

    # Advanced validation
    field_labels = service.get('field_labels') or {}
    link_label = field_labels.get('link', 'Link').lower()
    
    is_username_field = any(x in link_label for x in ['username', 'user', 'id', 'handle', '@'])
    
    if is_username_field:
        # For usernames, just ensure it's not too short and doesn't have spaces
        if len(link) < 2 or ' ' in link:
            await update.message.reply_text(f"❌ Invalid {field_labels.get('link', 'Link')}. Please enter a valid username/handle.")
            return ENTER_LINK
    else:
        # For links, check for common patterns
        if len(link) < 4 or ('.' not in link and '/' not in link):
            await update.message.reply_text(f"❌ Invalid {field_labels.get('link', 'Link')}. Please enter a valid URL.")
            return ENTER_LINK
        
    user_data['link'] = link
    
    # Initialize quantity with min
    user_data['quantity'] = int(service['min_qty'])
    text = (
        f"✅ {field_labels.get('link', 'Link')} saved.\n\n"
        f"🔢 **Select Quantity** (Min: {service['min_qty']} • Max: {service['max_qty']})\n"
        f"Use quick buttons or enter a number."
    )
    keyboard = [
        [InlineKeyboardButton("−10%", callback_data="qty_minus"), InlineKeyboardButton("+10%", callback_data="qty_plus")],
        [InlineKeyboardButton(f"Min ({service['min_qty']})", callback_data="qty_min"), InlineKeyboardButton(f"Max ({service['max_qty']})", callback_data="qty_max")],
        [InlineKeyboardButton("✏️ Enter number", callback_data="qty_custom")],
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    await update.message.reply_text(text, reply_markup=reply_markup)
    return ENTER_QUANTITY

@handler_error_wrapper
async def order_quantity_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return ENTER_QUANTITY
    qty_text = update.message.text
    if not qty_text.isdigit():
        await update.message.reply_text("❌ Please enter a valid number.")
        return ENTER_QUANTITY
        
    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END
        
    qty = int(qty_text)
    service = user_data.get('service')
    if not service:
        return ConversationHandler.END
    
    min_qty = int(service.get('min_qty', 1))
    max_qty = int(service.get('max_qty', 1000000))
    
    if qty < min_qty or qty > max_qty:
        await update.message.reply_text(f"❌ Quantity must be between {min_qty} and {max_qty}. Try again.")
        return ENTER_QUANTITY
    
    if qty <= 0:
        await update.message.reply_text("❌ Quantity must be greater than 0. Try again.")
        return ENTER_QUANTITY
        
    user_data['quantity'] = qty
    
    # Calculate Price using markup and user currency fx
    base_rate = float(service.get('rate_per_1000_base', 0))
    markup_pct = get_effective_markup(service)
    effective_rate_usd = base_rate * (1.0 + (markup_pct / 100.0))
    user_currency = user_data.get('currency', 'USD')
    
    cost_usd = (effective_rate_usd / 1000.0) * qty
    cost_val, cost_curr = get_price(cost_usd, user_currency)
    
    cost_str = format_price(cost_val, cost_curr)
    text = (
        f"📝 **Order Summary**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🛒 **Service:** {md(service['name'])}\n"
        f"🔗 **Link:** `{user_data.get('link', 'N/A')}`\n"
        f"🔢 **Quantity:** {qty:,}\n"
        f"💰 **Est. Cost:** {cost_str}\n"
        + (f"🎁 **Promo:** `{user_data.get('promo_code')}`\n" if user_data.get('promo_code') else "") +
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"❓ **Confirm this order?**"
    )
    
    keyboard = [
        [InlineKeyboardButton("✅ Confirm Order", callback_data="confirm_order")],
        [InlineKeyboardButton("🎁 " + ("Change" if user_data.get("promo_code") else "Apply") + " Promo Code", callback_data="order_promo")],
        [InlineKeyboardButton("❌ Cancel", callback_data="cancel_order")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return CONFIRM_ORDER

@handler_error_wrapper
async def qty_adjust(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return
    await query.answer()
    
    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END
        
    service = user_data.get('service')
    if not service:
        return ConversationHandler.END
        
    min_q = int(service['min_qty'])
    max_q = int(service['max_qty'])
    qty = int(user_data.get('quantity', min_q))
    
    if not query.data:
        return
        
    action = query.data.split("_")[1]
    if action == "minus":
        qty = max(min_q, int(qty * 0.9))
    elif action == "plus":
        qty = min(max_q, int(qty * 1.1) or (qty + 1))
    elif action == "min":
        qty = min_q
    elif action == "max":
        qty = max_q
    elif action == "custom":
        if query.message:
            await query.edit_message_text(f"✏️ Enter a quantity between {min_q} and {max_q}:")
        return ENTER_QUANTITY
        
    user_data['quantity'] = qty
    # Compute cost and show summary with confirm/cancel
    base_rate = float(service.get('rate_per_1000_base', 0))
    markup_pct = get_effective_markup(service)
    effective_rate_usd = base_rate * (1.0 + (markup_pct / 100.0))
    user_currency = user_data.get('currency', 'USD')
    cost_usd = (effective_rate_usd / 1000.0) * qty
    cost_val, cost_curr = get_price(cost_usd, user_currency)
    
    cost_str = format_price(cost_val, cost_curr)
    text = (
        f"📝 **Order Summary**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🛒 **Service:** {md(service['name'])}\n"
        f"🔗 **Link:** `{user_data.get('link', 'N/A')}`\n"
        f"🔢 **Quantity:** {qty:,}\n"
        f"💰 **Est. Cost:** {cost_str}\n"
        + (f"🎁 **Promo:** `{user_data.get('promo_code')}`\n" if user_data.get('promo_code') else "") +
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"❓ **Confirm this order?**"
    )
    keyboard = [
        [InlineKeyboardButton("✅ Confirm Order", callback_data="confirm_order")],
        [InlineKeyboardButton("🎁 " + ("Change" if user_data.get("promo_code") else "Apply") + " Promo Code", callback_data="order_promo")],
        [InlineKeyboardButton("❌ Cancel", callback_data="cancel_order")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    if query.message:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return CONFIRM_ORDER

@handler_error_wrapper
async def order_promo_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return
    await query.answer()
    if query.message:
        await query.edit_message_text(
            "🎁 **Apply Promo Code**\n\n"
            "Enter your promo code below:",
            reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🔙 Back", callback_data="back_to_summary")]]),
            parse_mode='Markdown'
        )
    return ENTER_PROMO

@handler_error_wrapper
async def order_promo_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return ENTER_PROMO
    promo_code = update.message.text.strip().upper()
    
    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END
        
    # Optional: Basic validation here or just let the edge function handle it
    # For better UX, let's at least check if it exists and is active
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()
    
    promo_res = safe_db_execute(supabase.table("promos").select("*")\
        .eq("code", promo_code)\
        .eq("is_active", True))
    
    # Filter by expiration in Python to be safe with timezone/logic
    valid_promos = []
    if promo_res and promo_res.data:
        for p in promo_res.data:
            expires = p.get('expires_at')
            if not expires or expires >= now:
                valid_promos.append(p)
    
    if not valid_promos:
        if update.message:
            await update.message.reply_text(
                "❌ **Invalid, expired, or inactive promo code.**\nTry again or skip:",
                reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🔙 Skip", callback_data="back_to_summary")]]),
                parse_mode='Markdown'
            )
        return ENTER_PROMO
    
    promo = valid_promos[0]
    user_data['promo_code'] = promo_code
    
    # Recalculate summary
    service = user_data.get('service')
    qty = user_data.get('quantity', 0)
    user_currency = user_data.get('currency', 'USD')
    
    if not service:
        return ConversationHandler.END
        
    base_rate = float(service.get('rate_per_1000_base', 0))
    markup_pct = get_effective_markup(service)
    effective_rate_usd = base_rate * (1.0 + (markup_pct / 100.0))
    
    cost_usd = (effective_rate_usd / 1000.0) * float(qty)
    
    # Apply discount for display purposes
    discount_amount = 0
    if isinstance(promo, dict) and promo.get('type') == 'percent':
        discount_amount = cost_usd * (promo.get('discount_value', 0) / 100)
    elif isinstance(promo, dict) and promo.get('type') == 'fixed':
        discount_amount = min(cost_usd, promo.get('discount_value', 0))
    
    final_cost_usd = cost_usd - discount_amount
    cost_val, cost_curr = get_price(final_cost_usd, user_currency)
    
    cost_str = format_price(cost_val, cost_curr)
    text = (
        f"✅ **Promo Applied: {md(promo_code)}**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🛒 **Service:** {md(service['name'])}\n"
        f"🔗 **Link:** `{user_data.get('link', 'N/A')}`\n"
        f"🔢 **Quantity:** {qty:,}\n"
        f"💰 **Final Cost:** {cost_str}\n\n"
        f"❓ **Confirm this order?**"
    )
    
    keyboard = [
        [InlineKeyboardButton("✅ Confirm Order", callback_data="confirm_order")],
        [InlineKeyboardButton("🎁 Change Promo", callback_data="order_promo")],
        [InlineKeyboardButton("❌ Cancel", callback_data="cancel_order")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    if update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return CONFIRM_ORDER

@handler_error_wrapper
async def back_to_summary(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if query:
        await query.answer()
    
    user_data = context.user_data if context.user_data is not None else {}
    service = user_data.get('service')
    qty = user_data.get('quantity', 0)
    user_currency = user_data.get('currency', 'USD')
    
    if not service:
        if query:
            await query.edit_message_text("❌ Service information missing.")
        return ConversationHandler.END
    
    base_rate = float(service.get('rate_per_1000_base', 0))
    markup_pct = get_effective_markup(service)
    effective_rate_usd = base_rate * (1.0 + (markup_pct / 100.0))
    cost_usd = (effective_rate_usd / 1000.0) * float(qty)
    
    # Check if promo was already applied
    promo_code = user_data.get('promo_code')
    if promo_code:
        from datetime import datetime, timezone
        now = datetime.now(timezone.utc).isoformat()
        promo_res = safe_db_execute(supabase.table("promos").select("*").eq("code", promo_code).eq("is_active", True).maybe_single())
        if promo_res and promo_res.data:
            promo = promo_res.data
            expires = promo.get('expires_at')
            if not expires or expires >= now:
                discount = (cost_usd * (promo.get('discount_value', 0) / 100)) if promo.get('type') == 'percent' else min(cost_usd, promo.get('discount_value', 0))
                cost_usd -= discount
            else:
                # Promo expired, clear it
                user_data['promo_code'] = None
                promo_code = None

    cost_val, cost_curr = get_price(cost_usd, user_currency)
    
    cost_str = format_price(cost_val, cost_curr)
    text = (
        f"📝 **Order Summary**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🛒 **Service:** {md(service['name'])}\n"
        f"🔗 **Link:** `{user_data.get('link', 'N/A')}`\n"
        f"🔢 **Quantity:** {qty:,}\n"
        f"💰 **Est. Cost:** {cost_str}\n"
        + (f"🎁 **Promo:** `{promo_code}`\n" if promo_code else "") +
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"❓ **Confirm this order?**"
    )
    
    keyboard = [
        [InlineKeyboardButton("✅ Confirm Order", callback_data="confirm_order")],
        [InlineKeyboardButton("🎁 " + ("Change" if promo_code else "Apply") + " Promo Code", callback_data="order_promo")],
        [InlineKeyboardButton("❌ Cancel", callback_data="cancel_order")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return CONFIRM_ORDER

@handler_error_wrapper
async def confirm_order(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not query:
        return ConversationHandler.END
    await query.answer()
    
    if query.data == "cancel_order":
        await query.edit_message_text("❌ Order cancelled.", reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]))
        return ConversationHandler.END
    
    # Validate BOT_INTERNAL_KEY configuration before proceeding
    if not BOT_INTERNAL_KEY or len(BOT_INTERNAL_KEY) < 32:
        logger.error("BOT_INTERNAL_KEY is not configured properly for order placement")
        await query.edit_message_text(
            "❌ **System Error**\n\nOrder placement is temporarily unavailable. "
            "Please contact support. (Error: SYSTEM_CONFIGURATION)",
            reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]),
            parse_mode='Markdown'
        )
        return ConversationHandler.END
        
    # Call Place Order (Edge Function)
    user = update.effective_user
    if not user:
        return ConversationHandler.END
    user_id_tg = user.id
    # Get UUID
    user_res = safe_db_execute(supabase.table("users").select("id, terms_accepted").eq("telegram_id", user_id_tg).maybe_single())
    if not user_res or not user_res.data:
        await query.edit_message_text(
            "❌ Error: User profile not found.",
            reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]])
        )
        return ConversationHandler.END

    if not user_res.data.get('terms_accepted'):
        await query.edit_message_text(
            "❌ **Terms of Service Not Accepted**\n\nTo place an order, you must first accept our Terms of Service. You can do this in the Mini App.",
            reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]),
            parse_mode='Markdown'
        )
        return ConversationHandler.END
    user_uuid = user_res.data['id']
    
    user_data = context.user_data
    if user_data is None:
        return ConversationHandler.END
        
    payload = {
        "user_id": user_uuid,
        "service_id": user_data.get('service_id'),
        "link": user_data.get('link'),
        "quantity": user_data.get('quantity'),
        "promo_code": user_data.get('promo_code'),
        "runs": user_data.get('runs'),
        "interval": user_data.get('interval'),
        "details": user_data.get('details', {})
    }
    
    if query.message:
        await query.edit_message_text("⏳ **Placing order...**", parse_mode='Markdown')
    
    try:
        # Invoke Edge Function with bot key
        response = supabase.functions.invoke(
            "place_order",
            invoke_options={"body": payload, "headers": {"x-bot-key": BOT_INTERNAL_KEY or ""}}
        )
        
        # Safe extraction of response data
        resp_data = {}
        if response:
            # supabase-py functions.invoke returns a response object with 'data' attribute or similar
            # If it's a dict already, use it. If it has a .data attribute, use that.
            if isinstance(response, dict):
                resp_data = response
            elif hasattr(response, 'data'):
                resp_data = getattr(response, 'data')
            else:
                resp_data = response

        if isinstance(resp_data, (bytes, str)):
            try:
                import json
                resp_data = json.loads(resp_data)
            except Exception:
                pass

        if isinstance(resp_data, dict) and resp_data.get('success'):
            order = resp_data.get('order', {})
            msg = (
                f"✅ **Order Placed Successfully!**\n\n"
                f"🆔 **Order ID:** `{order.get('id', 'N/A')}`\n"
                f"📈 **Status:** `{str(order.get('status', 'pending')).capitalize()}`\n\n"
                "You can track your order in the **My Orders** section."
            )
            if query.message:
                await query.edit_message_text(
                    msg,
                    reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]),
                    parse_mode='Markdown'
                )
            return ConversationHandler.END
        else:
            if not isinstance(resp_data, dict):
                resp_data = {}
            error_msg = resp_data.get('error', 'Unknown error occurred.')
            error_code = resp_data.get('code', 'UNKNOWN_ERROR')
            
            friendly_msg = "❌ **Order Failed**\n\n"
            if error_code == 'INSUFFICIENT_BALANCE':
                currency = resp_data.get('currency', 'USD')
                friendly_msg += f"💰 **Insufficient Balance**\nYour balance is too low for this order.\n\nRequired: {resp_data.get('required', 'N/A')} {currency}\nYour Balance: {resp_data.get('current', 'N/A')} {currency}"
            elif error_code == 'INVALID_QUANTITY':
                friendly_msg += f"🔢 **Invalid Quantity**\n{md(error_msg)}"
            elif error_code == 'SERVICE_NOT_FOUND':
                friendly_msg += "🛠 **Service Unavailable**\nThis service is currently not available."
            elif error_code == 'REQUIRED_FIELD_MISSING':
                friendly_msg += f"📝 **Missing Information**\n{md(error_msg)}"
            else:
                friendly_msg += f"⚠️ **Error:** {md(error_msg)}"
            
            friendly_msg += "\n\nWould you like to try again?"

            keyboard = [
                [InlineKeyboardButton("🔄 Retry Placement", callback_data="confirm_order")],
                [InlineKeyboardButton("🔙 Edit Order", callback_data="back_to_summary")],
                [InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]
            ]
            
            if query.message:
                await query.edit_message_text(
                    friendly_msg,
                    reply_markup=InlineKeyboardMarkup(keyboard),
                    parse_mode='Markdown'
                )
            return CONFIRM_ORDER
        
    except Exception as e:
        logger.error(f"Order failed: {e}")
        # Clear conversation state on error to prevent user being stuck
        if context.user_data is not None:
            context.user_data.clear()
        if query.message:
            keyboard = [[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]
            await query.edit_message_text(
                f"❌ **Error placing order:**\n{md(str(e))}\n\nReturning to main menu...",
                reply_markup=InlineKeyboardMarkup(keyboard),
                parse_mode='Markdown'
            )

    return ConversationHandler.END

@handler_error_wrapper
async def cancel_conv_order(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Fallback cancel command"""
    if update.callback_query:
        await update.callback_query.answer()
        await update.callback_query.edit_message_text("❌ Order cancelled.", reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]))
    elif update.message:
        await update.message.reply_text("❌ Order cancelled.", reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]))
    return ConversationHandler.END

order_conv_handler = ConversationHandler(
    entry_points=[
        CallbackQueryHandler(start_order, pattern="^svc_[0-9]+$"),
        CallbackQueryHandler(reorder_order, pattern="^reorder_"),
    ],
    states={
        ENTER_LINK: [MessageHandler(filters.TEXT & ~filters.COMMAND, order_link_input)],
        ENTER_QUANTITY: [
            MessageHandler(filters.TEXT & ~filters.COMMAND, order_quantity_input),
            CallbackQueryHandler(qty_adjust, pattern="^qty_"),
        ],
        ENTER_PROMO: [
            MessageHandler(filters.TEXT & ~filters.COMMAND, order_promo_input),
            CallbackQueryHandler(back_to_summary, pattern="^back_to_summary$"),
        ],
        CONFIRM_ORDER: [
            CallbackQueryHandler(confirm_order, pattern="^confirm_order$"),
            CallbackQueryHandler(order_promo_entry, pattern="^order_promo$"),
            CallbackQueryHandler(back_to_summary, pattern="^back_to_summary$"),
            CallbackQueryHandler(cancel_conv_order, pattern="^cancel_order$"),
        ]
    },
    fallbacks=[
        CommandHandler("cancel", cancel_conv_order),
        CallbackQueryHandler(cancel_conv_order, pattern="^cancel_order$")
    ],
    allow_reentry=True,
    per_message=False
)

search_conv_handler = ConversationHandler(
    entry_points=[CallbackQueryHandler(search_prompt, pattern="^svc_search$")],
    states={SEARCH_QUERY: [MessageHandler(filters.TEXT & ~filters.COMMAND, search_input)]},
    fallbacks=[CallbackQueryHandler(services_list, pattern="^menu_services$")],
    allow_reentry=True,
    per_message=False
)

@handler_error_wrapper
async def favorites_list(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Shows the user's favorite services.
    """
    query = update.callback_query
    if query:
        await query.answer()
    cancel_active(update)

    user = update.effective_user
    if not user:
        return
        
    user_tg = user.id
    user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user_tg).maybe_single())
    user_id = user_res.data['id'] if user_res and user_res.data else None
    if not user_id:
        if query and query.message:
            await query.edit_message_text("Please /start first.")
        elif update.message:
            await update.message.reply_text("Please /start first.")
        return
        
    # Fetch favorites joined with services and related markup data
    res = safe_db_execute(supabase.table("favorites").select("service_id, services(*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*))").eq("user_id", user_id))
    
    # Get user currency for price display
    user_res_curr = safe_db_execute(supabase.table("users").select("currency").eq("telegram_id", user_tg).maybe_single())
    user_currency = user_res_curr.data.get('currency', 'USD') if user_res_curr and user_res_curr.data else 'USD'

    if not res or not res.data:
        text = "⭐ **Your Favorites**\n\nYou haven't added any services to your favorites yet."
        keyboard = [[InlineKeyboardButton("🛍 Browse Services", callback_data="menu_services")],
                    [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]]
    else:
        text = "⭐ **Your Favorites**\n\nSelect a service to order:"
        keyboard = []
        for fav in (res.data or []):
            svc = fav.get('services')
            if svc:
                base_price = float(svc.get('rate_per_1000_base', 0))
                markup = get_effective_markup(svc)
                price_usd = base_price * (1 + (markup / 100))
                # Convert to user currency
                price_val, price_curr = get_price(price_usd, user_currency)
                price_str = format_price(price_val, price_curr)
                keyboard.append([InlineKeyboardButton(f"⭐ [{price_str}] {truncate_text(svc['name'], 24)}", callback_data=f"svc_{svc['id']}")])
        keyboard.append([InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")])
    
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query and query.message:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
