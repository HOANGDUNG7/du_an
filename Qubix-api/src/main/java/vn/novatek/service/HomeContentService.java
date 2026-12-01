package vn.novatek.service;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.dto.HomeContentDto.Item;
import vn.novatek.dto.HomeContentDto.Request;
import vn.novatek.entity.HomeContentItem;
import vn.novatek.repository.HomeContentItemRepository;

@Service
@RequiredArgsConstructor
public class HomeContentService {
    private final HomeContentItemRepository items;

    @Transactional(readOnly = true)
    public List<Item> publicItems() {
        return items.findByActiveTrueOrderByTypeAscSortOrderAscIdAsc().stream().map(Item::from).toList();
    }

    @Transactional(readOnly = true)
    public List<Item> adminItems() {
        return items.findAllByOrderByTypeAscSortOrderAscIdAsc().stream().map(Item::from).toList();
    }

    @Transactional
    public Item create(Request request) {
        HomeContentItem item = new HomeContentItem();
        apply(item, request);
        return Item.from(items.save(item));
    }

    @Transactional
    public Item update(Long id, Request request) {
        HomeContentItem item = find(id);
        apply(item, request);
        return Item.from(items.save(item));
    }

    @Transactional
    public String delete(Long id) {
        HomeContentItem item = find(id);
        String oldImage = item.getImageUrl();
        items.delete(item);
        return oldImage;
    }

    @Transactional
    public String replaceImage(Long id, String imageUrl) {
        HomeContentItem item = find(id);
        String oldImage = item.getImageUrl();
        item.setImageUrl(imageUrl);
        items.save(item);
        return oldImage;
    }

    @Transactional(readOnly = true)
    public String imageUrl(Long id) {
        return find(id).getImageUrl();
    }

    private HomeContentItem find(Long id) {
        return items.findById(id).orElseThrow(ApiException::notFound);
    }

    private static void apply(HomeContentItem item, Request request) {
        validateTarget(request.targetUrl());
        item.setType(request.type());
        item.setTitle(request.title().trim());
        item.setSubtitle(blankToNull(request.subtitle()));
        item.setMeta(blankToNull(request.meta()));
        item.setDescription(blankToNull(request.description()));
        item.setImageUrl(blankToNull(request.imageUrl()));
        item.setTargetUrl(blankToNull(request.targetUrl()));
        item.setArtKind(blankToNull(request.artKind()));
        item.setBackgroundColor(blankToNull(request.backgroundColor()));
        item.setBannerWidth(request.bannerWidth());
        item.setBannerHeight(request.bannerHeight());
        item.setSortOrder(request.sortOrder() == null ? 0 : request.sortOrder());
        item.setActive(request.active() == null || request.active());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static void validateTarget(String targetUrl) {
        if (targetUrl == null || targetUrl.isBlank()) return;
        String value = targetUrl.trim();
        if (!value.startsWith("/") || value.startsWith("//") || value.contains("\\") || value.contains("\n")) {
            throw ApiException.invalid("targetUrl", "Liên kết phải là đường dẫn nội bộ bắt đầu bằng /.");
        }
    }
}
