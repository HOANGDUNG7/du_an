package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.HomeContentItem;

public interface HomeContentItemRepository extends JpaRepository<HomeContentItem, Long> {
    List<HomeContentItem> findAllByOrderByTypeAscSortOrderAscIdAsc();
    List<HomeContentItem> findByActiveTrueOrderByTypeAscSortOrderAscIdAsc();
}
