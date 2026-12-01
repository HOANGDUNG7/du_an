package vn.novatek.mapper;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.novatek.dto.OrderDto.OrderItemDto;
import vn.novatek.dto.OrderDto.OrderResponse;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.entity.Order;
import vn.novatek.entity.OrderItem;

@Mapper
public interface OrderMapper {

    @Mapping(target = "id", source = "id")
    @Mapping(target = "variantName", source = "variantName")
    @Mapping(target = "reviewed", ignore = true)
    @Mapping(target = "reviewRating", ignore = true)
    @Mapping(target = "reviewComment", ignore = true)
    @Mapping(target = "reviewImages", ignore = true)
    @Mapping(target = "reviewedAt", ignore = true)
    OrderItemDto toItem(OrderItem item);

    @Mapping(target = "fullName", source = "recipientName")
    @Mapping(target = "phone", source = "recipientPhone")
    ShippingAddress toShipping(Order order);

    @Mapping(target = "paymentDeadline", source = "paymentDueAt")
    @Mapping(target = "subtotal", source = "goodsAmount")
    @Mapping(target = "note", source = "customerNote")
    @Mapping(target = "shippingAddress", source = ".")
    @Mapping(target = "history", ignore = true)
    OrderResponse toResponse(Order order);
}
