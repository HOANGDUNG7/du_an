package vn.novatek.service;

import java.util.Comparator;
import java.util.stream.Collectors;
import vn.novatek.entity.ProductAttributeValue;
import vn.novatek.entity.ProductVariant;

/** Formats the exact variant's selected attribute pairs for customer-facing labels and order snapshots. */
public final class VariantAttributeFormatter {
    private VariantAttributeFormatter() {}

    public static String format(ProductVariant variant) {
        String attributes = variant.getAttributeValues().stream()
                .filter(value -> value.getAttribute() != null)
                .sorted(Comparator.comparingInt((ProductAttributeValue value) -> value.getAttribute().getSortOrder())
                        .thenComparing(value -> value.getAttribute().getName(), String.CASE_INSENSITIVE_ORDER)
                        .thenComparingInt(ProductAttributeValue::getSortOrder)
                        .thenComparing(ProductAttributeValue::getId,
                                Comparator.nullsLast(Comparator.naturalOrder())))
                .map(value -> value.getAttribute().getName().trim() + ": " + value.getValue().trim())
                .collect(Collectors.joining(" | "));
        return attributes.isBlank() ? variant.getName() : attributes;
    }
}
