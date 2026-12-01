package vn.novatek.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.ApiException.StockProblem;
import vn.novatek.common.PageResponse;
import vn.novatek.common.Texts;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.dto.OrderDto.CreateOrderRequest;
import vn.novatek.dto.OrderDto.HistoryDto;
import vn.novatek.dto.OrderDto.OrderResponse;
import vn.novatek.dto.OrderDto.PaymentStatusResponse;
import vn.novatek.entity.*;
import vn.novatek.enums.*;
import vn.novatek.event.OrderCancelledEvent;
import vn.novatek.event.OrderPaymentConfirmedEvent;
import vn.novatek.event.OrderPlacedEvent;
import vn.novatek.mapper.OrderMapper;
import vn.novatek.repository.*;
import vn.novatek.repository.spec.OrderSpecs;
import vn.novatek.security.AuthUser;

@Service
@RequiredArgsConstructor
public class OrderService {

    /** Máy trạng thái đơn hàng (tài liệu yêu cầu mục 4.3): mọi bước không có ở đây đều bị từ chối. */
    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED = Map.of(
            OrderStatus.PENDING_CONFIRMATION, EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
            OrderStatus.CONFIRMED, EnumSet.of(OrderStatus.PACKING, OrderStatus.CANCELLED),
            OrderStatus.PACKING, EnumSet.of(OrderStatus.SHIPPING, OrderStatus.CANCELLED),
            OrderStatus.SHIPPING, EnumSet.of(OrderStatus.COMPLETED),
            OrderStatus.COMPLETED, EnumSet.noneOf(OrderStatus.class),
            OrderStatus.CANCELLED, EnumSet.noneOf(OrderStatus.class));

    private static final Set<OrderStatus> AWAITING_PAYMENT = EnumSet.of(OrderStatus.PENDING_CONFIRMATION, OrderStatus.CONFIRMED);

    private final OrderRepository orders;
    private final OrderStatusHistoryRepository history;
    private final PaymentEventRepository paymentEvents;
    private final RefundRepository refunds;
    private final OrderNoteRepository notes;
    private final ProductVariantRepository variantRepo;
    private final ProductRepository productRepo;
    private final UserRepository userRepo;
    private final CartItemRepository cartRepo;
    private final InventoryService inventory;
    private final CatalogRules rules;
    private final OrderCodeGenerator codes;
    private final OrderMapper mapper;
    private final AppProperties props;
    private final ApplicationEventPublisher events;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private ProductReviewRepository reviewRepo;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private SettingsService settingsService;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private VoucherService voucherService;

    private record IdempotencyEntry(OrderResponse response, Instant expiresAt) {}
    private static final long IDEMPOTENCY_TTL_MINUTES = 5;
    private final ConcurrentHashMap<String, IdempotencyEntry> idempotencyCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Object> idempotencyLocks = new ConcurrentHashMap<>();

    void setSettingsService(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    void setVoucherService(VoucherService voucherService) {
        this.voucherService = voucherService;
    }

    public static List<OrderStatus> allowedFrom(OrderStatus s) {
        return List.copyOf(ALLOWED.get(s));
    }

    // =====================================================================
    // Khách hàng
    // =====================================================================

    /** Một giao dịch: kiểm tra, tạo đơn, trừ kho, ghi lịch sử, xóa khỏi giỏ. Lỗi ở bước nào cũng hoàn tác tất cả. */
    @Transactional
    public OrderResponse create(AuthUser user, CreateOrderRequest req) {
        return createInternal(user, req);
    }

    /** Chống bấm đúp (double submit): cùng user + cùng Idempotency-Key trong 5 phút trả lại đúng đơn đã tạo. */
    @Transactional
    public OrderResponse create(AuthUser user, CreateOrderRequest req, String idempotencyKey) {
        String key = Texts.blankToNull(idempotencyKey);
        if (key == null) return createInternal(user, req);
        String cacheKey = user.id() + ":" + key;
        evictExpiredIdempotency();
        Object lock = idempotencyLocks.computeIfAbsent(cacheKey, k -> new Object());
        synchronized (lock) {
            IdempotencyEntry existing = idempotencyCache.get(cacheKey);
            if (existing != null && existing.expiresAt().isAfter(Instant.now())) {
                return existing.response();
            }
            OrderResponse created = createInternal(user, req);
            idempotencyCache.put(cacheKey, new IdempotencyEntry(created, Instant.now().plus(IDEMPOTENCY_TTL_MINUTES, ChronoUnit.MINUTES)));
            return created;
        }
    }

    private void evictExpiredIdempotency() {
        if (idempotencyCache.size() > 500) {
            Instant now = Instant.now();
            idempotencyCache.entrySet().removeIf(e -> e.getValue().expiresAt().isBefore(now));
            idempotencyLocks.keySet().removeIf(k -> !idempotencyCache.containsKey(k));
        }
    }

    private OrderResponse createInternal(AuthUser user, CreateOrderRequest req) {
        if (req == null || req.items() == null || req.items().isEmpty()) {
            throw ApiException.invalid("items", "Giỏ hàng đang trống.");
        }
        Map<Long, Integer> wanted = new LinkedHashMap<>();
        for (var i : req.items()) {
            if (i == null || i.variantId() == null || i.quantity() == null || i.quantity() <= 0 || i.quantity() > 999) {
                throw ApiException.invalid("items", "Số lượng mỗi sản phẩm phải từ 1 đến 999.");
            }
            int merged;
            try {
                merged = Math.addExact(wanted.getOrDefault(i.variantId(), 0), i.quantity());
            } catch (ArithmeticException ex) {
                throw ApiException.invalid("items", "Tổng số lượng sản phẩm vượt quá giới hạn cho phép.");
            }
            if (merged > 999) {
                throw ApiException.invalid("items", "Tổng số lượng mỗi phiên bản không vượt quá 999.");
            }
            wanted.put(i.variantId(), merged);
        }

        // khóa các phiên bản theo thứ tự id: hai đơn đặt đồng thời không thể bán vượt tồn kho
        Map<Long, ProductVariant> byId = variantRepo.lockAllByIdIn(wanted.keySet()).stream()
                .collect(Collectors.toMap(ProductVariant::getId, Function.identity()));

        List<StockProblem> problems = new ArrayList<>();
        wanted.forEach((id, q) -> {
            ProductVariant v = byId.get(id);
            if (v == null || !rules.sellable(v)) problems.add(new StockProblem(id, "UNAVAILABLE", 0));
            else if (v.getStock() == 0) problems.add(new StockProblem(id, "OUT_OF_STOCK", 0));
            else if (v.getStock() < q) problems.add(new StockProblem(id, "EXCEEDS_STOCK", v.getStock()));
        });
        if (!problems.isEmpty()) throw ApiException.stock(problems);

        Instant now = Instant.now();
        var a = req.shippingAddress();
        Order o = new Order();
        o.setUser(userRepo.getReferenceById(user.id()));
        o.setCode(codes.next());
        o.setRecipientName(a.fullName().trim());
        o.setRecipientPhone(a.phone().trim());
        o.setProvince(a.province().trim());
        o.setDistrict(a.district() == null ? "" : a.district().trim());
        o.setWard(a.ward().trim());
        o.setAddressLine(a.addressLine().trim());
        o.setCustomerNote(Texts.blankToNull(req.note()));
        o.setPaymentMethod(req.paymentMethod());
        o.setCreatedAt(now);

        long goods = 0;
        List<String> lines = new ArrayList<>();
        for (var e : wanted.entrySet()) {
            ProductVariant v = byId.get(e.getKey());
            Product p = v.getProduct();
            int q = e.getValue();
            OrderItem it = new OrderItem();                       // bản sao tại thời điểm đặt
            it.setVariantId(v.getId());
            it.setProductId(p.getId());
            it.setProductSlug(p.getSlug());
            it.setCategorySlug(p.getCategory().getSlug());
            it.setProductName(p.getName());
            String variantName = VariantAttributeFormatter.format(v);
            it.setVariantName(variantName);
            it.setColorName(v.getColorName());
            it.setSku(v.getSku());
            it.setImageUrl(v.getImageOverrideUrl() != null ? v.getImageOverrideUrl()
                    : v.getImageUrl() != null ? v.getImageUrl()
                    : p.getImages().isEmpty() ? null : p.getImages().get(0).getUrl());
            it.setUnitPrice(v.effectivePrice());                  // giá lấy từ CSDL, không tin giá từ frontend
            it.setQuantity(q);
            long lineTotal = Math.multiplyExact(v.effectivePrice(), (long) q);
            it.setLineTotal(lineTotal);
            o.addItem(it);
            goods = Math.addExact(goods, lineTotal);
            lines.add(p.getName() + " – " + variantName + " × " + q);
        }
        long freeThreshold = settingsService != null ? settingsService.freeShippingThreshold() : props.freeShippingThreshold();
        long standardFee = settingsService != null ? settingsService.shippingFee() : props.shippingFee();
        int deadlineHours = settingsService != null ? settingsService.bankTransferDeadlineHours() : props.bankTransferDeadlineHours();
        o.setGoodsAmount(goods);
        o.setDiscountAmount(0L);
        long initialFee = goods >= freeThreshold ? 0 : standardFee;
        o.setShippingFee(initialFee);
        o.setTotalAmount(Math.addExact(goods, initialFee));
        if (o.getPaymentMethod() == PaymentMethod.BANK_TRANSFER) {
            o.setPaymentDueAt(now.plus(deadlineHours, ChronoUnit.HOURS));
        } else if (o.getPaymentMethod() == PaymentMethod.VNPAY) {
            o.setPaymentDueAt(now.plus(15, ChronoUnit.MINUTES));
        }
        orders.save(o);

        if (voucherService != null && Texts.blankToNull(req.voucherCode()) != null) {
            VoucherService.Redemption red = voucherService.redeemForOrder(req.voucherCode(), user.id(), o, goods);
            o.setVoucherCode(red.code());
            o.setDiscountAmount(red.discountAmount());
            long netGoods = Math.max(0L, goods - red.discountAmount());
            long fee = netGoods >= freeThreshold ? 0 : standardFee;
            o.setShippingFee(fee);
            o.setTotalAmount(Math.addExact(netGoods, fee));
        }

        Actor actor = Actor.of(user);
        for (var e : wanted.entrySet()) {
            inventory.change(byId.get(e.getKey()), -e.getValue(), MovementType.ORDER, o.getId(), o.getCode(),
                    actor, "Đặt hàng " + o.getCode());
        }
        record(o, null, OrderStatus.PENDING_CONFIRMATION, actor, "Tạo đơn");
        cartRepo.deleteByUserAndVariants(user.id(), wanted.keySet());
        events.publishEvent(new OrderPlacedEvent(user.email(), user.fullName(), o.getCode(), o.getTotalAmount(),
                o.getPaymentMethod(), o.getPaymentDueAt(), lines));
        return mapper.toResponse(o);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> listMine(AuthUser user, String status, int page, int size) {
        Pageable p = Texts.page(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        Page<Order> res = status == null || status.isBlank()
                ? orders.findByUserId(user.id(), p)
                : orders.findByUserIdAndStatus(user.id(), parseStatus(status), p);
        return PageResponse.of(res, this::enrichReviews);
    }

    @Transactional(readOnly = true)
    public OrderResponse getMine(AuthUser user, String code) {
        Order o = orders.findByCodeAndUserId(code, user.id()).orElseThrow(ApiException::notFound);   // đơn người khác: 404
        return withHistory(o);
    }

    /** Trả về trạng thái thanh toán gọn nhẹ phục vụ polling; kiểm tra quyền sở hữu theo userId để chống IDOR. */
    @Transactional(readOnly = true)
    public PaymentStatusResponse paymentStatusMine(AuthUser user, String code) {
        Order o = orders.findByCodeAndUserId(code, user.id()).orElseThrow(ApiException::notFound);
        Instant paidAt = null;
        if (o.getPaymentStatus() == PaymentStatus.PAID || o.getPaymentStatus() == PaymentStatus.REFUNDED) {
            paidAt = paymentEvents.findByOrderIdOrderByCreatedAtAscIdAsc(o.getId()).stream()
                    .filter(ev -> ev.getType() != null && ev.getType().contains("PAID"))
                    .map(PaymentEvent::getCreatedAt)
                    .reduce((first, second) -> second)
                    .orElse(o.getUpdatedAt());
        }
        return new PaymentStatusResponse(
                o.getCode(),
                o.getStatus(),
                o.getPaymentMethod(),
                o.getPaymentStatus(),
                paidAt,
                o.getPaymentDueAt(),
                o.getTotalAmount());
    }

    @Transactional
    public OrderResponse cancelMine(AuthUser user, String code, String reason) {
        Order o = orders.findByCodeAndUserIdForUpdate(code, user.id()).orElseThrow(ApiException::notFound);
        if (o.getStatus() != OrderStatus.PENDING_CONFIRMATION) {
            throw ApiException.conflict("INVALID_TRANSITION", "Chỉ hủy được đơn đang chờ xác nhận.");
        }
        applyTransition(o, OrderStatus.CANCELLED, reason, null, null, null, Actor.of(user));
        return withHistory(o);
    }

    // =====================================================================
    // Quản trị
    // =====================================================================

    @Transactional(readOnly = true)
    public PageResponse<AdminOrderItem> list(String q, String status, String paymentStatus, String method,
                                             Instant from, Instant to, String group, String sort, int page, int size) {
        Instant now = Instant.now();
        String g = group == null || group.isBlank() ? null : group.toUpperCase();
        boolean byDue = "DUEAT".equalsIgnoreCase(sort);
        if (byDue) g = g == null ? "BANK_AWAITING" : g;   // chỉ đơn có hạn thanh toán mới sắp theo hạn được
        Sort s = byDue ? Sort.by(Sort.Direction.ASC, "paymentDueAt", "id") : Sort.by(Sort.Direction.DESC, "createdAt", "id");
        var spec = OrderSpecs.admin(q, parseStatusOrNull(status), parseEnum(PaymentStatus.class, paymentStatus),
                parseEnum(PaymentMethod.class, method), from, to, g, now);
        Page<Order> res = orders.findAll(spec, Texts.page(page, size, s));
        List<AdminOrderItem> items = toAdminItems(res.getContent());
        return PageResponse.of(items, res.getTotalElements(), res.getNumber(), res.getSize());
    }

    public List<AdminOrderItem> toAdminItems(Collection<Order> list) {
        Instant now = Instant.now();
        List<Long> ids = list.stream().map(Order::getId).toList();
        Set<Long> pendingRefund = ids.isEmpty() ? Set.of() : refunds.findByOrderIdIn(ids).stream()
                .filter(r -> r.getStatus() == RefundStatus.PENDING).map(Refund::getOrderId).collect(Collectors.toSet());
        return list.stream().map(o -> new AdminOrderItem(o.getId(), o.getCode(), o.getUser().getFullName(),
                o.getRecipientName(), o.getRecipientPhone(), o.getUser().getEmail(), o.getCreatedAt(),
                o.getPaymentDueAt(), dueState(o, now), o.getTotalAmount(), o.getPaymentMethod(),
                o.getPaymentStatus(), o.getStatus(), pendingRefund.contains(o.getId()))).toList();
    }

    @Transactional(readOnly = true)
    public AdminOrderDetail detail(Long id) {
        return buildDetail(orders.findById(id).orElseThrow(ApiException::notFound));
    }

    @Transactional
    public AdminOrderDetail transition(Long id, TransitionRequest r, AuthUser admin) {
        Order o = orders.findByIdForUpdate(id).orElseThrow(ApiException::notFound);   // khóa dòng đơn
        if (r.expectedStatus() != null && r.expectedStatus() != o.getStatus()) {
            throw ApiException.conflict("ORDER_CHANGED", "Đơn đã thay đổi, vui lòng tải lại trang.");
        }
        applyTransition(o, r.to(), r.reason(), r.carrier(), r.trackingCode(), r.note(), Actor.of(admin));
        return buildDetail(o);
    }

    /** Đơn chuyển khoản UNPAID đang ở PENDING_CONFIRMATION hoặc CONFIRMED mới xác nhận được; đơn đã hủy thì không. */
    @Transactional
    public AdminOrderDetail confirmPayment(Long id, String note, AuthUser admin) {
        Order o = orders.findByIdForUpdate(id).orElseThrow(ApiException::notFound);
        boolean ok = o.bankTransferUnpaid() && AWAITING_PAYMENT.contains(o.getStatus());
        if (!ok) throw ApiException.conflict("PAYMENT_NOT_CONFIRMABLE", "Đơn này không thể xác nhận thanh toán.");
        o.setPaymentStatus(PaymentStatus.PAID);
        payEvent(o, "PAID_CONFIRMED", Texts.blankToNull(note), Actor.of(admin));
        if (events != null && o.getUser() != null) {
            events.publishEvent(new OrderPaymentConfirmedEvent(
                    o.getUser().getEmail(), o.getUser().getFullName(),
                    o.getCode(), o.getTotalAmount(), o.getPaymentMethod(), Texts.blankToNull(note)));
        }
        return buildDetail(o);
    }

    @Transactional
    public AdminOrderDetail completeRefund(Long id, String note, AuthUser admin) {
        Order o = orders.findByIdForUpdate(id).orElseThrow(ApiException::notFound);
        if (o.getStatus() != OrderStatus.CANCELLED) {
            throw ApiException.conflict("ORDER_NOT_CANCELLED", "Chỉ có thể hoàn tiền cho đơn hàng đã hủy.");
        }
        Refund r = refunds.findByOrderId(id).orElseThrow(ApiException::notFound);
        if (r.getStatus() != RefundStatus.PENDING) {
            throw ApiException.conflict("REFUND_PROCESSED", "Khoản hoàn tiền này đã được xử lý.");
        }
        r.setStatus(RefundStatus.COMPLETED);
        r.setProcessedBy(admin.id());
        r.setProcessedByName(admin.fullName());
        r.setProcessedAt(Instant.now());
        r.setNote(Texts.blankToNull(note));
        o.setPaymentStatus(PaymentStatus.REFUNDED);
        payEvent(o, "REFUND_COMPLETED", Texts.blankToNull(note), Actor.of(admin));
        return buildDetail(o);
    }

    @Transactional
    public AdminOrderDetail addNote(Long id, String content, AuthUser admin) {
        Order o = orders.findById(id).orElseThrow(ApiException::notFound);
        OrderNote n = new OrderNote();
        n.setOrderId(id);
        n.setAdminId(admin.id());
        n.setAdminName(admin.fullName());
        n.setContent(content.trim());
        notes.save(n);
        return buildDetail(o);
    }

    // =====================================================================
    // Lõi chuyển trạng thái (đơn đã được khóa dòng)
    // =====================================================================

    /** Dùng chung cho khách hủy, Admin chuyển bước và tác vụ hệ thống tự hủy. */
    void applyTransition(Order o, OrderStatus to, String reason, String carrier, String tracking, String note, Actor actor) {
        OrderStatus from = o.getStatus();
        if (!ALLOWED.get(from).contains(to)) {
            throw ApiException.conflict("INVALID_TRANSITION", "Không thể chuyển đơn từ trạng thái hiện tại sang trạng thái này.");
        }
        if (actor.isCustomer() && !(to == OrderStatus.CANCELLED && from == OrderStatus.PENDING_CONFIRMATION)) {
            throw ApiException.forbidden("FORBIDDEN", "Bạn chỉ được hủy đơn đang chờ xác nhận.");
        }
        String historyNote = Texts.blankToNull(note);
        switch (to) {
            case PACKING -> {
                if ((o.getPaymentMethod() == PaymentMethod.BANK_TRANSFER || o.getPaymentMethod() == PaymentMethod.VNPAY)
                        && o.getPaymentStatus() != PaymentStatus.PAID) {
                    throw ApiException.conflict("PAYMENT_REQUIRED",
                            "Đơn thanh toán trực tuyến/chuyển khoản phải được xác nhận thanh toán trước khi đóng gói.");
                }
            }
            case SHIPPING -> {
                if (Texts.blankToNull(carrier) == null) throw ApiException.invalid("carrier", "Vui lòng nhập đơn vị vận chuyển.");
                if (Texts.blankToNull(tracking) == null) throw ApiException.invalid("trackingCode", "Vui lòng nhập mã vận đơn.");
                o.setCarrier(carrier.trim());
                o.setTrackingCode(tracking.trim());
            }
            case CANCELLED -> {
                String why = Texts.blankToNull(reason);
                if (actor.isAdmin() && why == null) throw ApiException.invalid("reason", "Bắt buộc nhập lý do hủy.");
                if (why == null) why = actor.isCustomer() ? "Khách hủy đơn" : "Hủy đơn";
                cancelInternal(o, why, actor);
                historyNote = why;
            }
            case COMPLETED -> {
                o.setCompletedAt(Instant.now());
                if (o.getPaymentMethod() == PaymentMethod.COD) {   // COD giao thành công thì tự động PAID
                    o.setPaymentStatus(PaymentStatus.PAID);
                    payEvent(o, "COD_PAID", "COD hoàn tất khi giao thành công", actor);
                }
                addSoldCount(o);
            }
            default -> { }
        }
        o.setStatus(to);
        record(o, from, to, actor, historyNote);
    }

    /** Hoàn kho đúng một lần nhờ cờ stockRestored; tạo yêu cầu hoàn tiền nếu đơn đã PAID. */
    private void cancelInternal(Order o, String why, Actor actor) {
        o.setCancelReason(why);
        if (!o.isStockRestored()) {
            List<Long> ids = o.getItems().stream().map(OrderItem::getVariantId).toList();
            Map<Long, ProductVariant> byId = variantRepo.lockAllByIdIn(ids).stream()
                    .collect(Collectors.toMap(ProductVariant::getId, Function.identity()));
            for (OrderItem it : o.getItems()) {
                ProductVariant v = byId.get(it.getVariantId());
                if (v != null) {   // phiên bản đã bị xóa cứng thì không còn gì để hoàn
                    inventory.change(v, it.getQuantity(), MovementType.CANCEL, o.getId(), o.getCode(), actor,
                            "Hủy đơn " + o.getCode());
                }
            }
            o.setStockRestored(true);
        }
        if (voucherService != null) {
            voucherService.restoreForOrder(o.getId());
        }
        boolean refundPending = false;
        if (o.getPaymentStatus() == PaymentStatus.PAID && refunds.findByOrderId(o.getId()).isEmpty()) {
            Refund r = new Refund();
            r.setOrderId(o.getId());
            r.setAmount(o.getTotalAmount());
            r.setReason(why);
            refunds.save(r);
            payEvent(o, "REFUND_REQUESTED", "Yêu cầu hoàn tiền " + o.getTotalAmount() + " VND: " + why, actor);
            refundPending = true;
        }
        if (events != null && o.getUser() != null) {
            events.publishEvent(new OrderCancelledEvent(
                    o.getUser().getEmail(), o.getUser().getFullName(),
                    o.getCode(), o.getTotalAmount(), why, refundPending));
        }
    }

    private void addSoldCount(Order o) {
        Map<Long, Integer> qty = new LinkedHashMap<>();
        o.getItems().forEach(i -> qty.merge(i.getProductId(), i.getQuantity(), Integer::sum));
        productRepo.findAllById(qty.keySet()).forEach(p -> p.setSoldCount(p.getSoldCount() + qty.get(p.getId())));
    }

    /** Dùng bởi tác vụ tự hủy đơn quá hạn (đã khóa dòng và kiểm tra lại điều kiện). */
    void cancelBySystem(Order o, String reason) {
        applyTransition(o, OrderStatus.CANCELLED, reason, null, null, null, Actor.SYSTEM);
    }

    // =====================================================================
    // Helpers
    // =====================================================================

    private void record(Order o, OrderStatus from, OrderStatus to, Actor actor, String note) {
        OrderStatusHistory h = new OrderStatusHistory();
        h.setOrderId(o.getId());
        h.setFromStatus(from);
        h.setToStatus(to);
        h.setActorType(actor.type());
        h.setActorId(actor.id());
        h.setActorName(actor.name());
        h.setNote(note);
        history.save(h);
    }

    private void payEvent(Order o, String type, String note, Actor actor) {
        PaymentEvent e = new PaymentEvent();
        e.setOrderId(o.getId());
        e.setType(type);
        e.setNote(note);
        e.setActorId(actor.id());
        e.setActorName(actor.name());
        paymentEvents.save(e);
    }

    /** Lịch sử hiển thị cho khách: người thực hiện là nhãn chung, không lộ tên nhân viên. */
    private OrderResponse enrichReviews(Order o) {
        OrderResponse base = mapper.toResponse(o);
        if (reviewRepo == null || o.getId() == null) return base;
        Map<Long, ProductReview> byItemId = reviewRepo.findByOrderIdIn(List.of(o.getId())).stream()
                .collect(Collectors.toMap(ProductReview::getOrderItemId, Function.identity(), (a, b) -> a));
        if (byItemId.isEmpty()) return base;
        var enriched = base.items().stream().map(it -> {
            ProductReview r = it.id() == null ? null : byItemId.get(it.id());
            return r == null ? it : it.withReview(r.getRating(), r.getComment(), r.imageList(), r.getCreatedAt());
        }).toList();
        return base.withItems(enriched);
    }

    private OrderResponse withHistory(Order o) {
        List<HistoryDto> h = history.findByOrderIdOrderByCreatedAtAscIdAsc(o.getId()).stream()
                .map(x -> new HistoryDto(x.getToStatus(), x.getCreatedAt(), label(x.getActorType()), x.getNote())).toList();
        return enrichReviews(o).withHistory(h);
    }

    private static String label(ActorType t) {
        return switch (t) {
            case CUSTOMER -> "Khách hàng";
            case ADMIN -> "Admin";
            case SYSTEM -> "Hệ thống";
        };
    }

    /** OVERDUE (đã quá hạn), SOON (sắp quá hạn) hoặc null. */
    private String dueState(Order o, Instant now) {
        if (!o.bankTransferUnpaid() || !AWAITING_PAYMENT.contains(o.getStatus()) || o.getPaymentDueAt() == null) return null;
        if (o.getPaymentDueAt().isBefore(now)) return "OVERDUE";
        return o.getPaymentDueAt().isBefore(now.plus(props.nearDueHours(), ChronoUnit.HOURS)) ? "SOON" : null;
    }

    private AdminOrderDetail buildDetail(Order o) {
        Instant now = Instant.now();
        List<HistoryAdmin> hist = history.findByOrderIdOrderByCreatedAtAscIdAsc(o.getId()).stream()
                .map(h -> new HistoryAdmin(h.getFromStatus(), h.getToStatus(), h.getActorType().name(),
                        h.getActorName(), h.getNote(), h.getCreatedAt())).toList();
        List<PaymentEventDto> pays = paymentEvents.findByOrderIdOrderByCreatedAtAscIdAsc(o.getId()).stream()
                .map(e -> new PaymentEventDto(e.getType(), e.getNote(), e.getActorName(), e.getCreatedAt())).toList();
        List<NoteDto> ns = notes.findByOrderIdOrderByCreatedAtAscIdAsc(o.getId()).stream()
                .map(n -> new NoteDto(n.getId(), n.getAdminName(), n.getContent(), n.getCreatedAt())).toList();
        RefundDto refund = refunds.findByOrderId(o.getId()).map(r -> new RefundDto(r.getAmount(), r.getReason(),
                r.getStatus(), r.getCreatedAt(), r.getProcessedByName(), r.getProcessedAt(), r.getNote())).orElse(null);
        return new AdminOrderDetail(o.getId(), o.getCode(), o.getUser().getId(), o.getUser().getFullName(),
                o.getUser().getEmail(), mapper.toShipping(o), o.getCustomerNote(), o.getStatus(), o.getPaymentMethod(),
                o.getPaymentStatus(), o.getCreatedAt(), o.getPaymentDueAt(), dueState(o, now), o.getCompletedAt(),
                o.getGoodsAmount(), o.getVoucherCode(), o.getDiscountAmount(), o.getShippingFee(), o.getTotalAmount(),
                o.getCarrier(), o.getTrackingCode(),
                o.getCancelReason(), o.isStockRestored(), o.getItems().stream().map(mapper::toItem).toList(),
                hist, pays, refund, ns, allowedFrom(o.getStatus()));
    }

    private static OrderStatus parseStatus(String s) {
        try {
            return OrderStatus.valueOf(s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Trạng thái đơn hàng không hợp lệ.");
        }
    }

    private static OrderStatus parseStatusOrNull(String s) {
        return s == null || s.isBlank() ? null : parseStatus(s);
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> type, String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return Enum.valueOf(type, s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Giá trị lọc không hợp lệ.");
        }
    }
}
